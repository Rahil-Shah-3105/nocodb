import logger from "../utils/logger.js";
export function mergeSwaggerSchema(swaggerCE, swaggerEE) {
logger.debug(`>>> Entering mergeSwaggerSchema(swaggerCE=${swaggerCE},swaggerEE=${swaggerEE})`);
logger.debug(`<<< Exiting mergeSwaggerSchema(swaggerCE=${swaggerCE},swaggerEE=${swaggerEE})`);
  return {
    ...swaggerCE,
    ...swaggerEE,
    paths: {
      ...swaggerCE.paths,
      ...swaggerEE.paths,
    },
    components: {
      ...swaggerCE.components,
      ...swaggerEE.components,
      schemas: {
        ...swaggerCE.components.schemas,
        ...swaggerEE.components.schemas,
      },
      responses: {
        ...swaggerCE.components.responses,
        ...swaggerEE.components.responses,
      },
    },
  };
}
