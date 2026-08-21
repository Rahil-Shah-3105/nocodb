import type { Edge, Node } from '@vue-flow/core'
import type { WorkflowNodeDefinition, WorkflowType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()
import { GeneralNodeID, INIT_WORKFLOW_NODES } from 'nocodb-sdk'
import { generateRandomUUID } from '~/utils/generateName'

/**
 * Filter nodes and edges based on edit permission
 * Removes Plus and Trigger nodes when user doesn't have edit permission
 */
const filterNodesByPermission = (nodes: Array<Node>, edges: Array<Edge>, hasEditPermission: boolean) => {
logger.debug(`>>> Entering filterNodesByPermission(nodes=${nodes},edges=${edges},hasEditPermission=${hasEditPermission})`);
  if (hasEditPermission) {
    return { nodes, edges }
  }

  // Filter out Plus and Trigger nodes when user doesn't have edit permission
  const filteredNodes = nodes.filter((node) => node.type !== GeneralNodeID.PLUS && node.type !== GeneralNodeID.TRIGGER)

logger.debug(`filterNodesByPermission(nodes=${nodes},edges=${edges},hasEditPermission=${hasEditPermission}): filteredNodes → ${filteredNodes}`);
  // Get IDs of filtered out nodes
  const filteredNodeIds = new Set(
    nodes.filter((node) => node.type === GeneralNodeID.PLUS || node.type === GeneralNodeID.TRIGGER).map((n) => n.id),
  )

logger.debug(`filterNodesByPermission(nodes=${nodes},edges=${edges},hasEditPermission=${hasEditPermission}): filteredNodeIds → ${filteredNodeIds}`);
  // Filter out edges connected to filtered nodes
  const filteredEdges = edges.filter((edge) => !filteredNodeIds.has(edge.source) && !filteredNodeIds.has(edge.target))

logger.debug(`filterNodesByPermission(nodes=${nodes},edges=${edges},hasEditPermission=${hasEditPermission}): filteredEdges → ${filteredEdges}`);
logger.debug(`<<< Exiting filterNodesByPermission(nodes=${nodes},edges=${edges},hasEditPermission=${hasEditPermission})`);
  return { nodes: filteredNodes, edges: filteredEdges }
}

/**
 * Get source nodes/edges based on permission
 * Don't use draft if user doesn't have edit permission
 */
const getSourceNodesAndEdges = (workflow: WorkflowType, hasEditPermission: boolean) => {
logger.debug(`>>> Entering getSourceNodesAndEdges(workflow=${workflow},hasEditPermission=${hasEditPermission})`);
  const sourceNodes = hasEditPermission
    ? workflow?.draft?.nodes || workflow?.nodes || INIT_WORKFLOW_NODES
    : workflow?.nodes || INIT_WORKFLOW_NODES

  const sourceEdges = hasEditPermission ? workflow?.draft?.edges || workflow?.edges || [] : workflow?.edges || []

logger.debug(`<<< Exiting getSourceNodesAndEdges(workflow=${workflow},hasEditPermission=${hasEditPermission})`);
  return { sourceNodes: sourceNodes as Array<Node>, sourceEdges: sourceEdges as Array<Edge> }
}

const generateUniqueNodeId = (nodes: Node[]): string => {
logger.debug(`>>> Entering generateUniqueNodeId(nodes=${nodes})`);
  let candidateId = generateRandomUUID()

logger.debug(`generateUniqueNodeId(nodes=${nodes}): candidateId → ${candidateId}`);
  // Keep incrementing until we find an ID that doesn't exist
  while (nodes.some((n) => n.id === candidateId)) {
    candidateId = generateRandomUUID()
  }

logger.debug(`<<< Exiting generateUniqueNodeId(nodes=${nodes})`);
  return candidateId
}

/**
 * Generate a unique trigger ID for webhook triggers
 * Format: trg_{8 alphanumeric characters}
 */
const generateTriggerId = (): string => {
logger.debug('>>> Entering generateTriggerId()');
  const uuid = generateRandomUUID()
  // Use first 8 characters of UUID (removing hyphens)
  const shortId = uuid.replace(/-/g, '').substring(0, 8)
logger.debug(`generateTriggerId(): uuid → ${uuid}`);
logger.debug(`generateTriggerId(): shortId → ${shortId}`);
  return `trg_${shortId}`
}

interface UIWorkflowNodeDefinition extends WorkflowNodeDefinition {
  input?: number
  output?: number
}

function transformNode(backendNode: WorkflowNodeDefinition): UIWorkflowNodeDefinition {
logger.debug(`>>> Entering transformNode(backendNode=${backendNode})`);
  const inputPorts = backendNode.ports.filter((p: any) => p.direction === 'input')
  const outputPorts = backendNode.ports.filter((p: any) => p.direction === 'output')

logger.debug(`transformNode(backendNode=${backendNode}): inputPorts → ${inputPorts}`);
  return {
    ...backendNode,
    input: inputPorts.length > 0 ? inputPorts.length : undefined,
    output: outputPorts.length > 0 ? outputPorts.length : undefined,
  }
logger.debug(`<<< Exiting transformNode(backendNode=${backendNode})`);
}

/**
 * Find all parent nodes (upstream nodes) for a given node
 * @param nodeId - The node ID to find parents for
 * @param edges - All edges in the workflow
 * @returns array of parent node IDs in execution order
 */
const findAllParentNodes = (nodeId: string, edges: Edge[]): string[] => {
logger.debug(`>>> Entering findAllParentNodes(nodeId=${nodeId},edges=${edges})`);
  const parents: string[] = []
  const visited = new Set<string>()

logger.debug(`findAllParentNodes(nodeId=${nodeId},edges=${edges}): visited → ${visited}`);
  const traverse = (currentId: string) => {
	logger.debug(`>>> Entering traverse(currentId=${currentId})`);
    if (visited.has(currentId)) return
    visited.add(currentId)

    // Find edges that point to this node
    const parentEdges = edges.filter((edge) => edge.target === currentId)

	logger.debug(`traverse(currentId=${currentId}): parentEdges → ${parentEdges}`);
    for (const edge of parentEdges) {
      if (edge.source && edge.source !== currentId) {
        // First traverse to parents of this parent (to maintain execution order)
        traverse(edge.source)
        // Then add this parent
        if (!parents.includes(edge.source)) {
          parents.push(edge.source)
        }
		logger.debug(`<<< Exiting traverse(currentId=${currentId})`);
      }
    }
  }

  traverse(nodeId)
logger.debug(`<<< Exiting findAllParentNodes(nodeId=${nodeId},edges=${edges})`);
  return parents
}

/**
 * Recursively prefix all variable keys (including children) with the node reference
 */
const prefixVariableKeysRecursive = (variable: any, prefix: string): any => {
logger.debug(`>>> Entering prefixVariableKeysRecursive(variable=${variable},prefix=${prefix})`);
  return {
    ...variable,
    key: `${prefix}.${variable.key}`,
    children: variable.children?.map((child: any) => prefixVariableKeysRecursive(child, prefix)),
  }
logger.debug(`<<< Exiting prefixVariableKeysRecursive(variable=${variable},prefix=${prefix})`);
}

/**
 * Generate a unique node title based on the node type title
 * E.g., 'NocoDB', 'NocoDB1', 'NocoDB2', etc.
 */
const generateUniqueNodeTitle = (nodeMeta: UIWorkflowNodeDefinition, nodes: Node[]): string => {
logger.debug(`>>> Entering generateUniqueNodeTitle(nodeMeta=${nodeMeta},nodes=${nodes})`);
  const baseTitle = nodeMeta.title

  // Get all existing node titles that start with this base title
  const existingTitles = nodes.map((n) => n.data?.title).filter((title): title is string => typeof title === 'string')

logger.debug(`generateUniqueNodeTitle(nodeMeta=${nodeMeta},nodes=${nodes}): existingTitles → ${existingTitles}`);
  // Check if base title is available (without number)
  if (!existingTitles.includes(baseTitle)) {
    return baseTitle
  }

  // Find the highest number used with this base title
  let maxNumber = 0
  const regex = new RegExp(`^${baseTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`)

logger.debug(`generateUniqueNodeTitle(nodeMeta=${nodeMeta},nodes=${nodes}): regex → ${regex}`);
  existingTitles.forEach((title) => {
    const match = title.match(regex)
    if (match && match[1]) {
      const num = parseInt(match[1], 10)
      if (num > maxNumber) {
        maxNumber = num
      }
    }
  })

  // Return the next available number
logger.debug(`<<< Exiting generateUniqueNodeTitle(nodeMeta=${nodeMeta},nodes=${nodes})`);
  return `${baseTitle}${maxNumber + 1}`
}

const findAllChildNodes = (nodeId: string, edges: Edge[]): Set<string> => {
logger.debug(`>>> Entering findAllChildNodes(nodeId=${nodeId},edges=${edges})`);
  const children = new Set<string>()
  const visited = new Set<string>()

logger.debug(`findAllChildNodes(nodeId=${nodeId},edges=${edges}): children → ${children}`);
logger.debug(`findAllChildNodes(nodeId=${nodeId},edges=${edges}): visited → ${visited}`);
  const traverse = (currentId: string) => {
    if (visited.has(currentId)) return
    visited.add(currentId)

    const childEdges = edges.filter((edge) => edge.source === currentId)

    for (const edge of childEdges) {
      if (edge.target) {
        children.add(edge.target)
        traverse(edge.target)
      }
    }
  }

  traverse(nodeId)
logger.debug(`<<< Exiting findAllChildNodes(nodeId=${nodeId},edges=${edges})`);
  return children
}

/**
 * Find which output port from an iterate node leads to a target node
 * Recursively follows edges to determine the port path
 * @param iterateNodeId - The iterate node ID
 * @param targetNodeId - The target node ID we're trying to reach
 * @param edges - All edges in the workflow
 * @returns The port ID ('body' or 'output') or null if no path found
 */
const findIterateNodePortForPath = (iterateNodeId: string, targetNodeId: string, edges: Edge[]): string | null => {
logger.debug(`>>> Entering findIterateNodePortForPath(iterateNodeId=${iterateNodeId},targetNodeId=${targetNodeId},edges=${edges})`);
  // Find all edges from the iterate node
  const iterateEdges = edges.filter((e) => e.source === iterateNodeId)

logger.debug(`findIterateNodePortForPath(iterateNodeId=${iterateNodeId},targetNodeId=${targetNodeId},edges=${edges}): iterateEdges → ${iterateEdges}`);
  // For each output port from the iterate node
  for (const edge of iterateEdges) {
    const portId = edge.sourceHandle

    // Check if this edge leads to the target node (directly or indirectly)
    const visited = new Set<string>()
    const queue = [edge.target]
	logger.debug(`findIterateNodePortForPath(iterateNodeId=${iterateNodeId},targetNodeId=${targetNodeId},edges=${edges}): visited → ${visited}`);

    while (queue.length > 0) {
      const currentNodeId = queue.shift()!
	logger.debug(`findIterateNodePortForPath(iterateNodeId=${iterateNodeId},targetNodeId=${targetNodeId},edges=${edges}): currentNodeId → ${currentNodeId}`);

      if (currentNodeId === targetNodeId) {
        // Found a path from this port to the target node
        return portId as string
      }

      if (visited.has(currentNodeId)) continue
      visited.add(currentNodeId)

      // Add all child nodes to the queue
      const childEdges = edges.filter((e) => e.source === currentNodeId)
      for (const childEdge of childEdges) {
	logger.debug(`findIterateNodePortForPath(iterateNodeId=${iterateNodeId},targetNodeId=${targetNodeId},edges=${edges}): childEdges → ${childEdges}`);
        queue.push(childEdge.target)
      }
    }
  }

logger.debug(`<<< Exiting findIterateNodePortForPath(iterateNodeId=${iterateNodeId},targetNodeId=${targetNodeId},edges=${edges})`);
  return null
}

/**
 * Update variable references in a string when a node is renamed
 * Replaces $('oldName') with $('newName') and $("oldName") with $("newName")
 * @param content - The string content to update
 * @param oldTitle - The old node title
 * @param newTitle - The new node title
 * @returns Updated string with replaced variable references
 */
const updateVariableReferences = (content: string, oldTitle: string, newTitle: string): string => {
logger.debug(`>>> Entering updateVariableReferences(content=${content},oldTitle=${oldTitle},newTitle=${newTitle})`);
  if (!ncIsString(content)) return content

  // Escape special regex characters in both titles
  const escapedOldTitle = oldTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const escapedNewTitle = newTitle.replace(/\$/g, '$$$$') // Escape $ for replacement string
logger.debug(`updateVariableReferences(content=${content},oldTitle=${oldTitle},newTitle=${newTitle}): escapedOldTitle → ${escapedOldTitle}`);
logger.debug(`updateVariableReferences(content=${content},oldTitle=${oldTitle},newTitle=${newTitle}): escapedNewTitle → ${escapedNewTitle}`);

  // Replace both single and double quoted references
  const singleQuoteRegex = new RegExp(`\\$\\('${escapedOldTitle}'\\)`, 'g')
  const doubleQuoteRegex = new RegExp(`\\$\\("${escapedOldTitle}"\\)`, 'g')

logger.debug(`updateVariableReferences(content=${content},oldTitle=${oldTitle},newTitle=${newTitle}): singleQuoteRegex → ${singleQuoteRegex}`);
logger.debug(`updateVariableReferences(content=${content},oldTitle=${oldTitle},newTitle=${newTitle}): doubleQuoteRegex → ${doubleQuoteRegex}`);
  let updated = content.replace(singleQuoteRegex, `$('${escapedNewTitle}')`)
  updated = updated.replace(doubleQuoteRegex, `$("${escapedNewTitle}")`)

logger.debug(`updateVariableReferences(content=${content},oldTitle=${oldTitle},newTitle=${newTitle}): updated → ${updated}`);
logger.debug(`<<< Exiting updateVariableReferences(content=${content},oldTitle=${oldTitle},newTitle=${newTitle})`);
  return updated
}
/**
 * Recursively update variable references in an object
 * @param obj - The object to update
 * @param oldTitle - The old node title
 * @param newTitle - The new node title
 * @returns Updated object with replaced variable references
 */
const updateVariableReferencesInObject = (obj: any, oldTitle: string, newTitle: string): any => {
logger.debug(`>>> Entering updateVariableReferencesInObject(obj=${obj},oldTitle=${oldTitle},newTitle=${newTitle})`);
  if (ncIsNullOrUndefined(obj)) return obj

  if (ncIsString(obj)) {
    return updateVariableReferences(obj, oldTitle, newTitle)
  }

  if (ncIsArray(obj)) {
    return obj.map((item) => updateVariableReferencesInObject(item, oldTitle, newTitle))
  }

  if (ncIsObject(obj)) {
    const updated: any = {}
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        updated[key] = updateVariableReferencesInObject(obj[key], oldTitle, newTitle)
      }
    }
    return updated
  }

logger.debug(`<<< Exiting updateVariableReferencesInObject(obj=${obj},oldTitle=${oldTitle},newTitle=${newTitle})`);
  return obj
}

export {
  filterNodesByPermission,
  getSourceNodesAndEdges,
  generateUniqueNodeId,
  generateTriggerId,
  transformNode,
  findAllParentNodes,
  prefixVariableKeysRecursive,
  generateUniqueNodeTitle,
  findAllChildNodes,
  findIterateNodePortForPath,
  updateVariableReferences,
  updateVariableReferencesInObject,
}

export type { UIWorkflowNodeDefinition }
