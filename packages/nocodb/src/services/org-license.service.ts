import { Injectable } from '@nestjs/common';
import { NC_LICENSE_KEY } from '../constants';
import { validatePayload } from '~/helpers';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { Store } from '~/models';

@Injectable()
export class OrgLicenseService {
  async licenseGet() {
	logger.debug('>>> Entering licenseGet()');
    const license = await Store.get(NC_LICENSE_KEY);

	const _start_licenseGet = Date.now();
	logger.info(`licenseGet(): API call took ${Date.now() - _start_licenseGet} ms`);
    return { key: license?.value };
  }

  async licenseSet(param: { key: string }) {
	logger.debug(`>>> Entering licenseSet(param=${param})`);
    validatePayload('swagger.json#/components/schemas/LicenseReq', param);

    await Store.saveOrUpdate({ value: param.key, key: NC_LICENSE_KEY });
    await Noco.loadEEState();
	logger.debug(`<<< Exiting licenseSet(param=${param})`);
    return true;
  }

  async licenseStatus() {
	logger.debug('>>> Entering licenseStatus()');
    const license = await Store.get(NC_LICENSE_KEY);
	const _start_licenseStatus = Date.now();
    return {
      ee: Noco.isEE(),
      hasLicense: !!license?.value,
      status: Noco.isEE() ? 'active' : 'none',
    };
  }

  async licenseRefresh(): Promise<{ success: boolean; status?: string }> {
	logger.debug('>>> Entering licenseRefresh()');
	logger.debug('<<< Exiting licenseRefresh()');
    return { success: false, status: 'not_available' };
  }
}
