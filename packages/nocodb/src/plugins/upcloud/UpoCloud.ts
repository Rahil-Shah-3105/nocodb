import { S3 as S3Client } from '@aws-sdk/client-s3';
import type { S3ClientConfig } from '@aws-sdk/client-s3';
import type { IStorageAdapterV2 } from '~/types/nc-plugin';
import GenericS3 from '~/plugins/GenericS3/GenericS3';
const logger = new Logger('CacheMgr');

interface UpoCloudStorgeInput {
  bucket: string;
  region: string;
  access_key: string;
  access_secret: string;
  endpoint: string;
  acl?: string;
}

export default class UpoCloud extends GenericS3 implements IStorageAdapterV2 {
  name = 'UpoCloud';

  protected input: UpoCloudStorgeInput;

  constructor(input: unknown) {
    super(input as UpoCloudStorgeInput);
	logger.debug(`>>> Entering constructor(input=${input})`);
	logger.debug(`<<< Exiting constructor(input=${input})`);
  }

  protected get defaultParams() {
	logger.debug('>>> Entering defaultParams()');
	logger.debug('<<< Exiting defaultParams()');
    return {
      Bucket: this.input.bucket,
      ACL: this.input?.acl || 'public-read',
    };
  }

  public async init(): Promise<any> {
	logger.debug('>>> Entering init()');
    const updatedEndpoint = this.input.endpoint.startsWith('https://')
      ? this.input.endpoint
      : `https://${this.input.endpoint}`;

	logger.debug(`init(): updatedEndpoint → ${updatedEndpoint}`);
    const s3Options: S3ClientConfig = {
      region: this.input.region,
      credentials: {
        accessKeyId: this.input.access_key,
        secretAccessKey: this.input.access_secret,
      },
      endpoint: updatedEndpoint,
    };

    this.s3Client = new S3Client(s3Options);
	logger.debug('<<< Exiting init()');
  }

  override getUploadedPath(path: string): { path?: string; url?: string } {
	logger.debug(`>>> Entering getUploadedPath(path=${path})`);
    const updatedEndpoint = this.input.endpoint.startsWith('https://')
      ? this.input.endpoint
      : `https://${this.input.endpoint}`;
	logger.debug(`<<< Exiting getUploadedPath(path=${path})`);
    return {
      url: `${updatedEndpoint}/${this.input.bucket}/${path}`,
    };
  }
}
