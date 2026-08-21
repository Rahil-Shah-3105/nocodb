import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import RedisMock from 'ioredis-mock';
import type { ServerOptions } from 'socket.io';
const logger = new Logger('CacheMgr');
import { getRedisURL } from '~/helpers/redisHelpers';

export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor: ReturnType<typeof createAdapter>;

  async connectToRedis(): Promise<void> {
    let pubClient;

    const redisUrl = getRedisURL();
	logger.debug(`connectToRedis(): redisUrl → ${redisUrl}`);

    if (redisUrl) {
	logger.debug('>>> Entering connectToRedis()');
      pubClient = new Redis(redisUrl);
    } else {
      pubClient = new RedisMock();
    }

	logger.debug(`connectToRedis(): pubClient → ${pubClient}`);
    const subClient = pubClient.duplicate();

	logger.debug(`connectToRedis(): subClient → ${subClient}`);
    this.adapterConstructor = createAdapter(pubClient, subClient);
	logger.debug('<<< Exiting connectToRedis()');
  }

  createIOServer(port: number, options?: ServerOptions): any {
	logger.debug(`>>> Entering createIOServer(port=${port},options=${options})`);
    const server = super.createIOServer(port, options);
	logger.debug(`createIOServer(port=${port},options=${options}): server → ${server}`);
    server.adapter(this.adapterConstructor);
	logger.debug(`<<< Exiting createIOServer(port=${port},options=${options})`);
    return server;
  }
}
