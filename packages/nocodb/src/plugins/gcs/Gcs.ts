import fs from 'fs';
import { promisify } from 'util';
import { Readable } from 'stream';
import { Storage } from '@google-cloud/storage';
import axios from 'axios';
import { OperationSource } from 'nocodb-sdk';
import type { GetSignedUrlConfig, StorageOptions } from '@google-cloud/storage';
import type { IStorageAdapterV2, XcFile } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { getFilteredAgents } from '~/utils/ssrf';
import { generateTempFilePath, waitForStreamClose } from '~/utils/pluginUtils';
import { NcError } from '~/helpers/ncError';
import { NC_ATTACHMENT_FIELD_SIZE } from '~/constants';

interface GoogleCloudStorageInput {
  client_email: string;
  private_key: string;
  bucket: string;
  project_id?: string;
  uniform_bucket_level_access?: boolean;
}

export default class Gcs implements IStorageAdapterV2 {
  name = 'Gcs';

  private storageClient: Storage;
  private bucketName: string;
  private input: GoogleCloudStorageInput;

  constructor(input: GoogleCloudStorageInput) {
	logger.debug(`>>> Entering constructor(input=${input})`);
    this.input = input;
  }

  protected patchKey(key: string): string {
    let patchedKey = decodeURIComponent(key);
	logger.debug(`patchKey(key=${key}): patchedKey → ${patchedKey}`);
    if (patchedKey.startsWith(`${this.bucketName}/`)) {
	logger.debug(`>>> Entering patchKey(key=${key})`);
      patchedKey = patchedKey.replace(`${this.bucketName}/`, '');
    }
	logger.debug(`<<< Exiting patchKey(key=${key})`);
    return patchedKey;
  }

  private aclConfig(): { predefinedAcl: 'publicRead' } | Record<string, never> {
	logger.debug('>>> Entering aclConfig()');
	logger.debug('<<< Exiting aclConfig()');
    return this.input.uniform_bucket_level_access
      ? {}
      : { predefinedAcl: 'publicRead' };
  }

  public async init(): Promise<void> {
    const options: StorageOptions = {
      credentials: {
        client_email: this.input.client_email,
        // replace \n with real line breaks to avoid
        // error:0909006C:PEM routines:get_name:no start line
        private_key: this.input.private_key.replace(/\\n/gm, '\n'),
      },
    };

    if (this.input.project_id) {
	logger.debug('>>> Entering init()');
      options.projectId = this.input.project_id;
    }

	logger.debug(`init(): options.projectId → ${options.projectId}`);
    this.bucketName = this.input.bucket;
    this.storageClient = new Storage(options);
  }

  public async test(): Promise<boolean> {
    try {
      const tempFile = generateTempFilePath();
	logger.debug(`test(): tempFile → ${tempFile}`);
      const createStream = fs.createWriteStream(tempFile);
	logger.debug(`test(): createStream → ${createStream}`);
      await waitForStreamClose(createStream);
      await this.fileCreate('nc-test-file.txt', {
        path: tempFile,
        mimetype: 'text/plain',
        originalname: 'temp.txt',
        size: createStream.bytesWritten.toString(),
      });
      await promisify(fs.unlink)(tempFile);
	logger.debug(`>>> Entering fileCreate(key=${key},file=${file})`);
	logger.debug(`<<< Exiting fileCreate(key=${key},file=${file})`);
      return true;
    } catch (e) {
	logger.debug('>>> Entering test()');
      NcError.pluginTestError(e?.message);
	logger.error('Exception in test():', (e as Error).message, e);
    }
	logger.debug('<<< Exiting test()');
  }

  public async fileRead(key: string): Promise<Buffer> {
    try {
      const file = this.storageClient
        .bucket(this.bucketName)
        .file(this.patchKey(key));
      const [exists] = await file.exists();
      if (!exists) {
		logger.debug(`>>> Entering fileRead(key=${key})`);
        NcError._.storageFileReadError(
          `File ${this.patchKey(key)} does not exist`,
        );
      }
      const [data] = await file.download();
      return data;
    } catch (e) {
      NcError._.storageFileReadError(e.message);
    }
  }

  public async fileCreate(key: string, file: XcFile): Promise<string> {
    try {
      const [uploadResponse] = await this.storageClient
        .bucket(this.bucketName)
        .upload(file.path, {
          destination: this.patchKey(key),
          contentType: file?.mimetype || 'application/octet-stream',
          gzip: true,
          metadata: {
            cacheControl: 'public, max-age=31536000',
          },
          ...this.aclConfig(),
        });

      return uploadResponse.publicUrl();
    } catch (e) {
      NcError._.storageFileCreateError(e.message);
    }
  }

  public async fileCreateByStream(
    key: string,
    stream: Readable,
    options: {
      mimetype?: string;
      size?: number;
    } = {},
  ): Promise<any> {
    try {
      const file = this.storageClient
        .bucket(this.bucketName)
        .file(this.patchKey(key));
      await new Promise<void>((resolve, reject) => {
        stream
          .pipe(
            file.createWriteStream({
              gzip: true,
              metadata: {
                contentType: options.mimetype || 'application/octet-stream',
                cacheControl: 'public, max-age=31536000',
              },
              ...this.aclConfig(),
            }),
          )
          .on('finish', () => resolve())
          .on('error', reject);
      });

      return file.publicUrl();
    } catch (e) {
      NcError._.storageFileStreamError(e.message);
    }
	logger.debug(`<<< Exiting fileCreateByStream(key=${key},stream=${stream},options=${options})`);
  }

  public async fileCreateByUrl(
    destPath: string,
    url: string,
    { fetchOptions: { buffer } = { buffer: false } },
  ): Promise<{ url: string; data: any }> {
    try {
      const response = await axios.get(url, {
        ...getFilteredAgents({ url, source: OperationSource.PLUGINS }),
        responseType: buffer ? 'arraybuffer' : 'stream',
        maxContentLength: NC_ATTACHMENT_FIELD_SIZE,
      });

	const _startApi_fileCreateByUrl = Date.now();
	logger.info(`fileCreateByUrl(destPath=${destPath}, url=${url}): API call took ${Date.now() - _startApi_fileCreateByUrl} ms`);
	logger.debug(`fileCreateByUrl(destPath=${destPath},url=${url}): response → ${response}`);
      const file = this.storageClient.bucket(this.bucketName).file(destPath);
      await file.save(response.data);

	logger.debug(`fileCreateByUrl(destPath=${destPath},url=${url}): file → ${file}`);
      return { url: file.publicUrl(), data: response.data };
    } catch (e) {
	logger.debug(`>>> Entering fileCreateByUrl(destPath=${destPath},url=${url})`);
      NcError._.storageFileCreateError(
        `Failed to create file from URL: ${e.message}`,
      );
	logger.debug(`<<< Exiting fileCreateByUrl(destPath=${destPath},url=${url})`);
    }
	logger.error(`Exception in fileCreateByUrl(destPath=${destPath},url=${url}): ${(e as Error).message}`, e);
  }

  public async fileDelete(path: string): Promise<void> {
    try {
      await this.storageClient.bucket(this.bucketName).file(path).delete();
    } catch (e) {
	logger.debug(`>>> Entering fileDelete(path=${path})`);
      NcError._.storageFileDeleteError(e.message);
	logger.debug(`<<< Exiting fileDelete(path=${path})`);
    }
	logger.error(`Exception in fileDelete(path=${path}): ${(e as Error).message}`, e);
  }

  public async fileReadByStream(key: string): Promise<Readable> {
    const file = this.storageClient
      .bucket(this.bucketName)
      .file(this.patchKey(key));

    // Check if file exists before creating stream
    const [exists] = await file.exists();
    if (!exists) {
	logger.debug(`>>> Entering fileReadByStream(key=${key})`);
      NcError._.storageFileReadError(
        `File ${this.patchKey(key)} does not exist`,
      );
    }

	logger.debug(`<<< Exiting fileReadByStream(key=${key})`);
    return file.createReadStream();
  }

  public async getDirectoryList(path: string): Promise<string[]> {
    try {
      const [files] = await this.storageClient
        .bucket(this.bucketName)
        .getFiles({
          prefix: path,
        });
	logger.debug(`>>> Entering getDirectoryList(path=${path})`);
	logger.debug(`<<< Exiting getDirectoryList(path=${path})`);
      return files.map((file) => file.name);
    } catch (e) {
      NcError._.storageFileReadError(`Failed to list directory: ${e.message}`);
    }
  }

  public async getSignedUrl(
    key: string,
    expiresInSeconds = 7200,
    pathParameters?: { [key: string]: string },
  ): Promise<string> {
    try {
      const options: GetSignedUrlConfig = {
        version: 'v4',
        action: 'read',
        expires: Date.now() + expiresInSeconds * 1000,
        responseDisposition: pathParameters?.ResponseContentDisposition,
        responseType: pathParameters?.ResponseContentType,
      };

      const [url] = await this.storageClient
        .bucket(this.bucketName)
        .file(this.patchKey(key))
        .getSignedUrl(options);

      return url;
    } catch (e) {
	logger.debug(`>>> Entering getSignedUrl(key=${key},expiresInSeconds=${expiresInSeconds},pathParameters=${pathParameters})`);
      NcError._.storageFileReadError(
        `Failed to generate signed URL: ${e.message}`,
      );
	logger.debug(`<<< Exiting getSignedUrl(key=${key},expiresInSeconds=${expiresInSeconds},pathParameters=${pathParameters})`);
    }
	logger.error(`Exception in getSignedUrl(key=${key},expiresInSeconds=${expiresInSeconds},pathParameters=${pathParameters}): ${(e as Error).message}`, e);
  }

  public async scanFiles(globPattern: string): Promise<Readable> {
    // Remove all dots from the prefix
    globPattern = globPattern.replace(/\./g, '');

    // Remove the leading slash
    globPattern = globPattern.replace(/^\//, '');

    // Make sure pattern starts with nc/uploads/
    if (!globPattern.startsWith('nc/uploads/')) {
	logger.debug(`>>> Entering scanFiles(globPattern=${globPattern})`);
      globPattern = `nc/uploads/${globPattern}`;
    }

    const stream = new Readable({
      objectMode: true,
      read() {},
    });

    try {
	logger.debug(`scanFiles(globPattern=${globPattern}): globPattern → ${globPattern}`);
	logger.debug(`scanFiles(globPattern=${globPattern}): stream → ${stream}`);
      const fileStream = this.storageClient
        .bucket(this.input.bucket)
        .getFilesStream({
          prefix: globPattern,
          autoPaginate: true,
        });

      fileStream.on('error', (error) => {
        stream.destroy(error);
      });

      fileStream.on('data', (file) => {
        stream.push(file.name);
      });

      fileStream.on('end', () => {
        stream.push(null);
      });

	logger.debug(`<<< Exiting scanFiles(globPattern=${globPattern})`);
      return stream;
    } catch (e) {
      stream.destroy(new Error(`Failed to scan files: ${e.message}`));
      NcError._.storageFileReadError(`Failed to scan files: ${e.message}`);
    }
  }

  getUploadedPath(path: string): { path?: string; url?: string } {
	logger.debug(`>>> Entering getUploadedPath(path=${path})`);
    // TODO: verify this
	logger.debug(`<<< Exiting getUploadedPath(path=${path})`);
    return {
      url: this.storageClient
        .bucket(this.bucketName)
        .file(this.patchKey(path))
        .publicUrl(),
    };
  }
}
