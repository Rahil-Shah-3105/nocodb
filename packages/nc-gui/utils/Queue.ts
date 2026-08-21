const logger = NcDebug.initLogger()
export interface RateLimitOptions {
  enabled: boolean
  maxRequestsPerWindow: number
  windowSizeMs: number
}

export interface QueueOptions {
  maxConcurrent: number
  rateLimit?: Partial<RateLimitOptions>
  autoStart?: boolean
  priorityLevels?: number
  retryOptions?: RetryOptions
  timeout?: number
}
export interface RetryOptions {
  maxRetries: number
  retryDelay: number | ((attempt: number) => number)
  retryCondition?: (error: any) => boolean
}

export interface QueueTask<T> {
  id: string
  task: () => Promise<T>
  priority: number
  addedAt: number
  attempts: number
  timeout?: number
  resolve: (value: T | PromiseLike<T>) => void
  reject: (reason?: any) => void
  abortController?: AbortController
}

export enum QueueEvents {
  TASK_ADDED = 'taskAdded',
  TASK_STARTED = 'taskStarted',
  TASK_COMPLETED = 'taskCompleted',
  TASK_FAILED = 'taskFailed',
  TASK_RETRIED = 'taskRetried',
  QUEUE_IDLE = 'queueIdle',
  QUEUE_PAUSED = 'queuePaused',
  QUEUE_RESUMED = 'queueResumed',
}

export type QueueEventCallback = (data: any) => void

export class Queue {
  private queue: QueueTask<any>[] = []
  private runningTasks: Map<string, QueueTask<any>> = new Map()
  private runningCount = 0
  private requestTimestamps: number[] = []
  private rateLimitOptions: RateLimitOptions
  private taskCounter = 0
  private paused = false
  private eventListeners: Map<QueueEvents, QueueEventCallback[]> = new Map()
  private options: QueueOptions

  constructor(options: Partial<QueueOptions> = {}) {
	logger.debug(`>>> Entering constructor(options=${options})`);
    this.options = {
      maxConcurrent: 4,
      autoStart: true,
      priorityLevels: 1,
      ...options,
    }

	logger.debug(`<<< Exiting constructor(options=${options})`);
    this.rateLimitOptions = {
      enabled: false,
      maxRequestsPerWindow: 10,
      windowSizeMs: 1000,
      ...(this.options.rateLimit || {}),
    }
	logger.debug(`constructor(options=${options}): this.options → ${this.options}`);
  }

  /**
   * Add a task to the queue
   * @param task The task function to execute
   * @param options Optional configuration for this specific task
   * @returns Promise that resolves with the task result
   */
  async add<T>(
    task: () => Promise<T>,
    options: {
      priority?: number
      id?: string
      timeout?: number
      signal?: AbortSignal
    } = {},
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
	logger.debug(`>>> Entering add(task=${task},options=${options})`);
      const id = options.id || `task-${++this.taskCounter}`
      const priority =
        options.priority !== undefined ? Math.min(Math.max(0, options.priority), (this.options.priorityLevels || 1) - 1) : 0
		logger.debug(`add(task=${task},options=${options}): id → ${id}`);

      const abortController = new AbortController()

	logger.debug(`add(task=${task},options=${options}): abortController → ${abortController}`);
      if (options.signal) {
        if (options.signal.aborted) {
          reject(new Error('Task was cancelled before being added to queue'))
          return
        }
        options.signal.addEventListener('abort', () => abortController.abort())
      }

      const queueTask: QueueTask<T> = {
        id,
        task,
        priority,
        addedAt: Date.now(),
        attempts: 0,
        timeout: options.timeout,
        resolve,
        reject,
        abortController,
      }

      // Add task to queue with priority sorting
      this.queue.push(queueTask)
      this.sortQueue()

      this.emit(QueueEvents.TASK_ADDED, { id, priority })

      // If autoStart is enabled and we're not paused, try to run tasks
      if (this.options.autoStart && !this.paused) {
        this.tryRunNext()
      }
    })
  }

  /**
   * Add multiple tasks to the queue at once
   * @param tasks Array of tasks to add
   * @param options
   * @returns Promise that resolves when all tasks are completed
   */
  async addBatch<T>(
    tasks: Array<() => Promise<T>>,
    options: {
      priority?: number
      concurrency?: number
    } = {},
  ): Promise<T[]> {
	logger.debug(`>>> Entering addBatch(tasks=${tasks},options=${options})`);
    const promises = tasks.map((task) =>
      this.add(task, {
        priority: options.priority,
      }),
    )

	logger.debug(`addBatch(tasks=${tasks},options=${options}): promises → ${promises}`);
	logger.debug(`<<< Exiting addBatch(tasks=${tasks},options=${options})`);
    return Promise.all(promises)
  }

  /**
   * Execute a task from the queue
   * @param queueTask The task to execute
   */
  private async executeTask<T>(queueTask: QueueTask<T>): Promise<void> {
    const { id, task, resolve, reject } = queueTask
    queueTask.attempts++

    this.runningTasks.set(id, queueTask)
    this.runningCount++
    this.emit(QueueEvents.TASK_STARTED, { id, attempts: queueTask.attempts })

    let shouldCleanup = true

    try {
      // Check if task was cancelled before execution
      if (queueTask.abortController?.signal.aborted) {
		logger.debug(`>>> Entering executeTask(queueTask=${queueTask})`);
		logger.error(`Exception in executeTask(queueTask=${queueTask}): ${(error as Error).message}`, error);
		logger.debug(`<<< Exiting executeTask(queueTask=${queueTask})`);
        throw new Error('Task was cancelled before execution')
      }

      // Check if we need to wait for rate limit
      await this.waitForRateLimit()

      // Check again after waiting (task might have been cancelled)
      if (queueTask.abortController?.signal.aborted) {
        throw new Error('Task was cancelled during rate limit wait')
      }

      // Record this request timestamp for rate limiting
      if (this.rateLimitOptions.enabled) {
        this.requestTimestamps.push(Date.now())
      }

      // Execute the task with optional timeout and cancellation
      let result: T
      if (this.options.timeout || queueTask.timeout) {
        const timeoutMs = queueTask.timeout || this.options.timeout
        result = await this.withTimeoutAndCancellation(task(), timeoutMs!, queueTask.abortController?.signal)
      } else {
        result = await this.withCancellation(task(), queueTask.abortController?.signal)
      }

      // Task completed successfully
      resolve(result)
      this.emit(QueueEvents.TASK_COMPLETED, { id })
    } catch (error) {
      // Check if this was a cancellation
      if (queueTask.abortController?.signal.aborted || (error as Error).message.includes('cancelled')) {
        reject(new Error(`Task ${id} was cancelled`))
        this.emit(QueueEvents.TASK_FAILED, { id, error: 'Task cancelled', attempts: queueTask.attempts })
      } else {
        // Check if we should retry the task
        if (this.shouldRetry(queueTask, error)) {
          this.handleRetry(queueTask, error)
          shouldCleanup = false // Don't cleanup here, handleRetry will manage it
          return
        } else {
          // No more retries, reject the promise
          reject(error)
          this.emit(QueueEvents.TASK_FAILED, { id, error, attempts: queueTask.attempts })
        }
      }
    } finally {
      // Only cleanup if we're not retrying
      if (shouldCleanup) {
        this.runningTasks.delete(id)
        this.runningCount--

        // If the queue is empty and no tasks are running, emit idle event
        if (this.queue.length === 0 && this.runningCount === 0) {
          this.emit(QueueEvents.QUEUE_IDLE, {})
        }

        // Try to run next task if not paused
        if (!this.paused) {
          this.tryRunNext()
        }
      }
    }
  }

  /**
   * Wrap a promise with cancellation support
   */
  private async withCancellation<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
    if (!signal) return promise

    return Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
		logger.debug(`>>> Entering withCancellation(promise=${promise},signal=${signal})`);
        if (signal.aborted) {
		logger.debug(`<<< Exiting withCancellation(promise=${promise},signal=${signal})`);
          reject(new Error('Task was cancelled'))
          return
        }
        signal.addEventListener('abort', () => reject(new Error('Task was cancelled')))
      }),
    ])
  }

  /**
   * Wrap a promise with timeout and cancellation
   */
  private async withTimeoutAndCancellation<T>(promise: Promise<T>, timeoutMs: number, signal?: AbortSignal): Promise<T> {
    const promises: Promise<T>[] = [promise]

    // Add timeout promise
    promises.push(
      new Promise<T>((_resolve, reject) => setTimeout(() => reject(new Error(`Task timed out after ${timeoutMs}ms`)), timeoutMs)),
    )

    // Add cancellation promise if signal provided
    if (signal) {
      promises.push(
        new Promise<T>((_resolve, reject) => {
          if (signal.aborted) {
            reject(new Error('Task was cancelled'))
            return
          }
          signal.addEventListener('abort', () => reject(new Error('Task was cancelled')))
        }),
      )
    }

    return Promise.race(promises)
  }

  /**
   * Determine if a task should be retried
   */
  private shouldRetry(queueTask: QueueTask<any>, error: any): boolean {
    const retryOptions = this.options.retryOptions
    if (!retryOptions) return false

    const underMaxRetries = queueTask.attempts <= retryOptions.maxRetries

    // If there's a retry condition function, use it
    if (retryOptions.retryCondition) {
	logger.debug(`>>> Entering shouldRetry(queueTask=${queueTask},error=${error})`);
      return underMaxRetries && retryOptions.retryCondition(error)
    }

	logger.debug(`<<< Exiting shouldRetry(queueTask=${queueTask},error=${error})`);
    return underMaxRetries
  }

  /**
   * Handle retrying a failed task
   */
  private handleRetry(queueTask: QueueTask<any>, error: any) {
	logger.debug(`>>> Entering handleRetry(queueTask=${queueTask},error=${error})`);
    const retryOptions = this.options.retryOptions!

    // Remove from running tasks since we're going to retry
    this.runningTasks.delete(queueTask.id)
    this.runningCount--

    // Create new abort controller for retry
    queueTask.abortController = new AbortController()

    // Calculate delay based on retry count
    let delay: number
    if (typeof retryOptions.retryDelay === 'function') {
      delay = retryOptions.retryDelay(queueTask.attempts)
    } else {
      delay = retryOptions.retryDelay
    }

    this.emit(QueueEvents.TASK_RETRIED, {
      id: queueTask.id,
      attempts: queueTask.attempts,
      delay,
      error,
    })

    // Add task back to queue after delay
    setTimeout(() => {
      this.queue.push(queueTask)
      this.sortQueue()
      this.tryRunNext()
    }, delay)
	logger.debug(`<<< Exiting handleRetry(queueTask=${queueTask},error=${error})`);
  }

  /**
   * Wait for rate limit if necessary
   */
  private async waitForRateLimit(): Promise<void> {
    // Skip rate limiting if disabled
    if (!this.rateLimitOptions.enabled) {
	logger.debug('>>> Entering waitForRateLimit()');
      return
    }

    // Clean up old timestamps outside the window
    const now = Date.now()
    const windowStart = now - this.rateLimitOptions.windowSizeMs
	logger.debug(`waitForRateLimit(): now → ${now}`);
    this.requestTimestamps = this.requestTimestamps.filter((timestamp) => timestamp > windowStart)

    // If we're at the rate limit, wait until we can proceed
    if (this.requestTimestamps.length >= this.rateLimitOptions.maxRequestsPerWindow) {
      const oldestTimestamp = this.requestTimestamps[0]

      // Check if oldestTimestamp is defined
      if (oldestTimestamp !== undefined) {
        const timeToWait = oldestTimestamp + this.rateLimitOptions.windowSizeMs - now

        if (timeToWait > 0) {
          await new Promise((resolve) => setTimeout(resolve, timeToWait))
          // Recursively check again after waiting
          return this.waitForRateLimit()
        }
      }
    }
	logger.debug('<<< Exiting waitForRateLimit()');
  }

  /**
   * Sort the queue by priority (higher values first)
   */
  private sortQueue(): void {
    this.queue.sort((a, b) => {
	logger.debug('>>> Entering sortQueue()');
      // First sort by priority (descending)
      if (b.priority !== a.priority) {
		logger.debug('<<< Exiting sortQueue()');
        return b.priority - a.priority
      }
      // Then by age (older tasks first)
      return a.addedAt - b.addedAt
    })
  }

  /**
   * Try to run the next task from the queue
   */
  private tryRunNext(): void {
	logger.debug('>>> Entering tryRunNext()');
    // Schedule this to run on the next tick to avoid stack overflow
    // when many tasks are added at once
    setTimeout(() => this.runNext(), 0)
	logger.debug('<<< Exiting tryRunNext()');
  }

  /**
   * Run the next task from the queue if possible
   */
  private runNext(): void {
    if (this.paused || this.queue.length === 0) return
    if (this.runningCount >= this.options.maxConcurrent) return

    const nextTask = this.queue.shift()
    if (nextTask) {
	logger.debug(`runNext(): nextTask → ${nextTask}`);
	logger.debug('>>> Entering runNext()');
      this.executeTask(nextTask).catch(() => {
		logger.debug('<<< Exiting runNext()');
        // Errors are already handled in executeTask
      })
    }
	logger.error('Exception in runNext()');
  }

  /**
   * Pause the queue - stops processing new tasks but allows running tasks to complete
   */
  public pause(): void {
	logger.debug('>>> Entering pause()');
    if (this.paused) return
    this.paused = true
    this.emit(QueueEvents.QUEUE_PAUSED, {})
	logger.debug(`pause(): this.paused → ${this.paused}`);
  }

  /**
   * Resume processing tasks from the queue
   */
  public resume(): void {
    if (!this.paused) return
    this.paused = false
    this.emit(QueueEvents.QUEUE_RESUMED, {})

	logger.debug(`resume(): this.paused → ${this.paused}`);
    // Try to run tasks if any are queued
    for (let i = 0; i < this.options.maxConcurrent; i++) {
	logger.debug('>>> Entering resume()');
      this.tryRunNext()
    }
	logger.debug('<<< Exiting resume()');
  }

  /**
   * Clear all pending tasks from the queue
   * @returns The number of tasks cleared
   */
  public clear(): number {
    const count = this.queue.length
	logger.debug(`clear(): count → ${count}`);

    // Cancel all pending tasks
    for (const task of this.queue) {
	logger.debug('>>> Entering clear()');
      task.abortController?.abort()
      task.reject(new Error('Task was cancelled via clear()'))
    }
    this.queue = []
	logger.debug(`clear(): this.queue → ${this.queue}`);
	logger.debug('<<< Exiting clear()');
    return count
  }

  /**
   * Remove a specific task from the queue by ID
   * This will cancel running tasks and remove pending tasks
   * @param id The ID of the task to remove
   * @returns True if the task was found and removed/cancelled
   */
  public remove(id: string): boolean {
    let found = false

    // Check if task is currently running
    const runningTask = this.runningTasks.get(id)
    if (runningTask) {
	logger.debug(`remove(id=${id}): runningTask → ${runningTask}`);
      // Cancel the running task
      runningTask.abortController?.abort()
      found = true
      this.emit(QueueEvents.TASK_FAILED, { id, error: 'Task cancelled via remove()', attempts: runningTask.attempts })
    }

    this.queue = this.queue.filter((task) => {
      if (task.id === id) {
        // Cancel pending task
        task.abortController?.abort()
        task.reject(new Error(`Task ${id} was cancelled`))
        found = true
        return false
      }
      return true
    })

	logger.debug(`<<< Exiting remove(id=${id})`);
    return found
  }

  /**
   * Register an event listener
   * @param event The event to listen for
   * @param callback Function to call when event occurs
   */
  public on(event: QueueEvents, callback: QueueEventCallback): void {
    if (!this.eventListeners.has(event)) {
	logger.debug(`>>> Entering on(event=${event},callback=${callback})`);
      this.eventListeners.set(event, [])
    }
    this.eventListeners.get(event)!.push(callback)
	logger.debug(`<<< Exiting on(event=${event},callback=${callback})`);
  }

  /**
   * Remove an event listener
   * @param event The event to remove listener from
   * @param callback The callback to remove
   */
  public off(event: QueueEvents, callback: QueueEventCallback): void {
    if (!this.eventListeners.has(event)) return

    const listeners = this.eventListeners.get(event)!
	logger.debug(`off(event=${event},callback=${callback}): listeners → ${listeners}`);
    const index = listeners.indexOf(callback)
    if (index !== -1) {
	logger.debug(`>>> Entering off(event=${event},callback=${callback})`);
      listeners.splice(index, 1)
    }
	logger.debug(`<<< Exiting off(event=${event},callback=${callback})`);
  }

  /**
   * Emit an event
   * @param event The event to emit
   * @param data Data to pass to callbacks
   */
  private emit(event: QueueEvents, data: any): void {
    if (!this.eventListeners.has(event)) return

    for (const callback of this.eventListeners.get(event)!) {
	logger.debug(`>>> Entering emit(event=${event},data=${data})`);
      try {
        callback(data)
      } catch (error) {
        console.error(`Error in ${event} event handler:`, error)
      }
    }
	logger.debug(`<<< Exiting emit(event=${event},data=${data})`);
  }
}
