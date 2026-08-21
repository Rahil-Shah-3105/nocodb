import { S3 as S3Client } from '@aws-sdk/client-s3';

import type { S3ClientConfigType } from '@aws-sdk/client-s3';
import type { IStorageAdapterV2 } from '~/types/nc-plugin';
import GenericS3 from '~/plugins/GenericS3/GenericS3';
const logger = new Logger('CacheMgr');

interface R2ObjectStorageInput {
  bucket: string;
  access_key: string;
  access_secret: string;
  hostname: string;
  region: string;
}

export default class R2 extends GenericS3 implements IStorageAdapterV2 {
  name = 'R2';

  protected input: R2ObjectStorageInput;

  constructor(input: unknown) {
    super(input as R2ObjectStorageInput);
	logger.debug(`>>> Entering constructor(input=${input})`);
	logger.debug(`<<< Exiting constructor(input=${input})`);
  }

  protected get defaultParams() {
	logger.debug('>>> Entering defaultParams()');
	logger.debug('<<< Exiting defaultParams()');
    return {
      Bucket: this.input.bucket,
      // R2 does not support ACL
      ACL: 'private',
    };
  }

  protected patchKey(key: string): string {
	logger.debug(`>>> Entering patchKey(key=${key})`);
	logger.debug(`<<< Exiting patchKey(key=${key})`);
    return decodeURI(key);
  }

  protected patchUploadReturnKey(key: string): string {
	logger.debug(`>>> Entering patchUploadReturnKey(key=${key})`);
    // R2 by default encodes the key. But we expect the key to be decoded.
	logger.debug(`<<< Exiting patchUploadReturnKey(key=${key})`);
    return decodeURI(key);
  }

  public async init(): Promise<any> {
	logger.debug('>>> Entering init()');
    const s3Options: S3ClientConfigType = {
      region: 'auto',
      endpoint: this.input.hostname,
      credentials: {
        accessKeyId: this.input.access_key,
        secretAccessKey: this.input.access_secret,
      },
    };

    this.s3Client = new S3Client(s3Options);
	logger.debug('<<< Exiting init()');
  }

  override getUploadedPath(path: string): { path?: string; url?: string } {
	logger.debug(`>>> Entering getUploadedPath(path=${path})`);
	logger.debug(`<<< Exiting getUploadedPath(path=${path})`);
    return {
      // bucket in path should already be included in hostname
      url: `${this.input.hostname}/${path}`,
    };
  }
}
