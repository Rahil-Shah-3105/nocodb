import { S3 as S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import type { S3ClientConfig } from '@aws-sdk/client-s3';
import type { IStorageAdapterV2 } from '~/types/nc-plugin';
import GenericS3 from '~/plugins/GenericS3/GenericS3';
const logger = new Logger('CacheMgr');
import { S3_PATCH_KEYS } from '~/constants';
import { NcError } from '~/helpers/ncError';

interface S3Input {
  bucket: string;
  region?: string;
  access_key?: string;
  access_secret?: string;
  endpoint?: string;
  acl?: string;
  force_path_style?: boolean;
}

export default class S3 extends GenericS3 implements IStorageAdapterV2 {
  name = 'S3';

  protected input: S3Input;

  constructor(input: any) {
    super(input as S3Input);
	logger.debug(`>>> Entering constructor(input=${input})`);
	logger.debug(`<<< Exiting constructor(input=${input})`);
  }

  get defaultParams() {
	logger.debug('>>> Entering defaultParams()');
	logger.debug('<<< Exiting defaultParams()');
    return {
      ...(this.input.acl ? { ACL: this.input.acl } : {}),
      Bucket: this.input.bucket,
    };
  }

  protected patchKey(key: string): string {
    if (!this.input.force_path_style) {
	logger.debug(`>>> Entering patchKey(key=${key})`);
      return key;
    }

    if (
      S3_PATCH_KEYS.some((k) => key.startsWith(`${this.input.bucket}/nc/${k}`))
    ) {
      key = key.replace(`${this.input.bucket}/`, '');
    }

	logger.warn(`patchKey(key=${key}): key → ${key}`);
	logger.debug(`<<< Exiting patchKey(key=${key})`);
    return key;
  }

  public async init(): Promise<any> {
    const s3Options: S3ClientConfig = {
      region: this.input.region,
      forcePathStyle: this.input.force_path_style ?? false,
    };

    if (this.input.access_key && this.input.access_secret) {
	logger.debug('>>> Entering init()');
      s3Options.credentials = {
        accessKeyId: this.input.access_key,
        secretAccessKey: this.input.access_secret,
      };
    }

	logger.debug(`init(): s3Options.credentials → ${s3Options.credentials}`);
    if (this.input.endpoint) {
      s3Options.endpoint = this.input.endpoint;
	logger.debug(`init(): s3Options.endpoint → ${s3Options.endpoint}`);
    }

    this.s3Client = new S3Client(s3Options);
	logger.debug('<<< Exiting init()');
  }

  protected async upload(uploadParams): Promise<any> {
    try {
      const upload = new Upload({
        client: this.s3Client,
        params: { ...this.defaultParams, ...uploadParams },
      });

      const data = await upload.done();
	logger.debug(`upload(uploadParams=${uploadParams}): data → ${data}`);

      if (data) {
		logger.debug(`>>> Entering upload(uploadParams=${uploadParams})`);
        const endpoint = this.input.endpoint
          ? new URL(this.input.endpoint).host
          : `s3.${this.input.region}.amazonaws.com`;

        if (this.input.force_path_style) {
          return `https://${endpoint}/${this.input.bucket}/${uploadParams.Key}`;
        }

		logger.error(`Exception in upload(uploadParams=${uploadParams}): ${(error as Error).message}`, error);
		logger.debug(`<<< Exiting upload(uploadParams=${uploadParams})`);
        return `https://${this.input.bucket}.${endpoint}/${uploadParams.Key}`;
      } else {
        NcError._.storageFileCreateError('Upload failed or no data returned.');
      }
    } catch (error) {
      NcError._.storageFileCreateError(error.message);
    }
  }

  override getUploadedPath(path: string): { path?: string; url?: string } {
	logger.debug(`>>> Entering getUploadedPath(path=${path})`);
    const usePath = path.startsWith('/') ? path.replace(/$\/+/, '') : path;
	logger.debug(`getUploadedPath(path=${path}): usePath → ${usePath}`);
    // TODO: more configurable urls, like using path-styles and CNAME
    // https://docs.aws.amazon.com/AmazonS3/latest/userguide/VirtualHosting.html
	logger.debug(`<<< Exiting getUploadedPath(path=${path})`);
    return {
      url: `https://${this.input.bucket}.s3.${this.input.region}.amazonaws.com/${usePath}`,
    };
  }
}
