import { S3 as S3Client } from '@aws-sdk/client-s3';
import type { S3ClientConfig } from '@aws-sdk/client-s3';
import type { IStorageAdapterV2 } from '~/types/nc-plugin';
import GenericS3 from '~/plugins/GenericS3/GenericS3';
const logger = new Logger('CacheMgr');

interface SpacesObjectStorageInput {
  bucket: string;
  region: string;
  access_key: string;
  access_secret: string;
  acl?: string;
}

export default class Spaces extends GenericS3 implements IStorageAdapterV2 {
  name = 'Spaces';

  protected input: SpacesObjectStorageInput;

  constructor(input: unknown) {
    super(input as SpacesObjectStorageInput);
	logger.debug(`>>> Entering constructor(input=${input})`);
	logger.debug(`<<< Exiting constructor(input=${input})`);
  }

  protected patchUploadReturnKey(key: string): string {
    // Spaces for some reason, returns the Path Style URl, if the file size is more than 6MB
    // So we need to convert it to Virtual Hosted Style URL
    if (!key.startsWith(`https://${this.input.bucket}.${this.input.region}`)) {
	logger.debug(`>>> Entering patchUploadReturnKey(key=${key})`);
      key = `https://${this.input.bucket}.${
        this.input.region
      }.digitaloceanspaces.com/${key.replace(
        `${this.input.region}.digitaloceanspaces.com/${this.input.bucket}/`,
        '',
      )}`;
	logger.warn(`patchUploadReturnKey(key=${key}): key → ${key}`);
    }
    key = decodeURI(key);
    return key;
  }

  protected patchKey(key: string): string {
    // This is to fix the existing keys which are in Path Style URL
    const pattern = `${this.input.region}.digitaloceanspaces.com/${this.input.bucket}/`;
    if (key.startsWith(pattern)) {
	logger.debug(`>>> Entering patchKey(key=${key})`);
      key = key.replace(pattern, '');
    }
	logger.warn(`patchKey(key=${key}): key → ${key}`);
	logger.debug(`<<< Exiting patchKey(key=${key})`);
    return key;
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
    const s3Options: S3ClientConfig = {
      region: 'us-east-1',
      forcePathStyle: false,
      credentials: {
        accessKeyId: this.input.access_key,
        secretAccessKey: this.input.access_secret,
      },
      endpoint: `https://${this.input.region || 'nyc3'}.digitaloceanspaces.com`,
    };

    this.s3Client = new S3Client(s3Options);
	logger.debug('<<< Exiting init()');
  }

  override getUploadedPath(path: string): { path?: string; url?: string } {
	logger.debug(`>>> Entering getUploadedPath(path=${path})`);
	logger.debug(`<<< Exiting getUploadedPath(path=${path})`);
    return {
      url: `https://${this.input.bucket}.${
        this.input.region || 'nyc3'
      }.digitaloceanspaces.com/${path}`,
    };
  }
}
