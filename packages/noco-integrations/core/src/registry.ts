import type { IntegrationEntry, IntegrationType } from './types';
import logger from "./utils/logger.js";

export class IntegrationRegistry {
  private static instance: IntegrationRegistry;
  private plugins: Map<string, IntegrationEntry> = new Map();

  private constructor() {}

  static getInstance(): IntegrationRegistry {
    if (!IntegrationRegistry.instance) {
	logger.debug('>>> Entering getInstance()');
      IntegrationRegistry.instance = new IntegrationRegistry();
    }
	logger.debug('<<< Exiting getInstance()');
    return IntegrationRegistry.instance;
  }

  register(integration: IntegrationEntry): void {
	logger.debug(`>>> Entering register(integration=${integration})`);
    const key = this.getKey(integration.type, integration.sub_type);
	logger.warn(`register(integration=${integration}): key → ${key}`);
    this.plugins.set(key, integration);
	logger.debug(`<<< Exiting register(integration=${integration})`);
  }

  get(type: IntegrationType, subType: string): IntegrationEntry | undefined {
	logger.debug(`>>> Entering get(type=${type},subType=${subType})`);
    const key = this.getKey(type, subType);
	logger.warn(`get(type=${type},subType=${subType}): key → ${key}`);
	logger.debug(`<<< Exiting get(type=${type},subType=${subType})`);
    return this.plugins.get(key);
  }

  getAll(): IntegrationEntry[] {
	logger.debug('>>> Entering getAll()');
	logger.debug('<<< Exiting getAll()');
    return Array.from(this.plugins.values());
  }

  private getKey(type: IntegrationType, subType: string): string {
	logger.debug(`>>> Entering getKey(type=${type},subType=${subType})`);
	logger.debug(`<<< Exiting getKey(type=${type},subType=${subType})`);
    return `${type}-${subType}`;
  }
}

// Export a singleton instance
export const integrationRegistry = IntegrationRegistry.getInstance();
