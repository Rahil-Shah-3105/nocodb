import fs from 'fs';
import { promisify } from 'util';
import { Readable } from 'stream';
import path from 'path';
import axios from 'axios';
import { OperationSource } from 'nocodb-sdk';
import {
  GetObjectCommand,
  type PutObjectCommandInput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Upload } from '@aws-sdk/lib-storage';
import type { PutObjectRequest, S3 as S3Client } from '@aws-sdk/client-s3';
import type { IStorageAdapterV2, XcFile } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { getFilteredAgents } from '~/utils/ssrf';
import { generateTempFilePath, waitForStreamClose } from '~/utils/pluginUtils';
import { NcError } from '~/helpers/ncError';
import { NC_ATTACHMENT_FIELD_SIZE } from '~/constants';

interface GenericObjectStorageInput {
  bucket: string;
  region?: string;
  access_key?: string;
  access_secret?: string;
}

export default class GenericS3 implements IStorageAdapterV2 {
  public name;

  protected s3Client: S3Client;
  protected input: GenericObjectStorageInput;

  constructor(input: GenericObjectStorageInput) {
	logger.debug(`>>> Entering constructor(input=${input})`);
    this.input = input;
  }

  protected get defaultParams() {
	logger.debug('>>> Entering defaultParams()');
	logger.debug('<<< Exiting defaultParams()');
    return {
      Bucket: this.input.bucket,
    };
  }

  public async init(): Promise<any> {
	logger.debug('>>> Entering init()');
    // Placeholder, should be initialized in child class
	logger.debug('<<< Exiting init()');
  }

  protected patchKey(key: string): string {
	logger.debug(`>>> Entering patchKey(key=${key})`);
	logger.debug(`<<< Exiting patchKey(key=${key})`);
    return key;
  }

  protected patchUploadReturnKey(key: string): string {
	logger.debug(`>>> Entering patchUploadReturnKey(key=${key})`);
	logger.debug(`<<< Exiting patchUploadReturnKey(key=${key})`);
    return key;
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
        size: '',
      });
      await promisify(fs.unlink)(tempFile);
	logger.debug(`>>> Entering fileCreate(key=${key},file=${file})`);
	logger.debug(`<<< Exiting fileCreate(key=${key},file=${file})`);
      return true;
    } catch (e) {
	logger.debug('>>> Entering test()');
      NcError._.pluginTestError(e?.message);
	logger.error('Exception in test():', (e as Error).message, e);
    }
	logger.debug('<<< Exiting test()');
  }

  public async fileRead(key: string): Promise<any> {
    try {
      const fileStream = await this.fileReadByStream(key);
	logger.debug(`fileRead(key=${key}): fileStream → ${fileStream}`);

      return new Promise((resolve, reject) => {
	logger.debug(`>>> Entering fileRead(key=${key})`);
        const chunks: any[] = [];
		logger.debug(`<<< Exiting fileRead(key=${key})`);
        fileStream.on('data', (chunk) => {
          chunks.push(chunk);
        });

        fileStream.on('end', () => {
          const buffer = Buffer.concat(chunks);
          resolve(buffer);
        });

        fileStream.on('error', (err) => {
          reject(err);
        });
      });
    } catch (error) {
	logger.error(`Exception in fileRead(key=${key}): ${(error as Error).message}`, error);
      NcError._.storageFileReadError(error.message);
    }
  }

  async fileCreate(key: string, file: XcFile): Promise<any> {
    try {
      const fileStream = fs.createReadStream(file.path);

      fileStream.on('error', (err) => {
        NcError._.storageFileCreateError(err.message);
      });

      return await this.fileCreateByStream(key, fileStream, {
        mimetype: file?.mimetype,
      });
    } catch (error) {
      NcError._.storageFileCreateError(error.message);
    }
  }

  async fileCreateByStream(
    key: string,
    stream: Readable,
    options?: {
      mimetype?: string;
    },
  ): Promise<string | null> {
    try {
      const streamError = new Promise<void>((_, reject) => {
        stream.on('error', (err) => {
          reject(err);
        });
      });

      const uploadParams = {
        ...this.defaultParams,
        Body: stream,
        Key: key,
        ContentType: options?.mimetype || 'application/octet-stream',
      };

      const upload = this.upload(uploadParams);

      return await Promise.race([upload, streamError]);
    } catch (error) {
      NcError._.storageFileStreamError(error.message);
	logger.debug(`>>> Entering upload(uploadParams=${uploadParams})`);
	logger.error(`Exception in upload(uploadParams=${uploadParams}): ${(error as Error).message}`, error);
    }
	logger.debug(`<<< Exiting upload(uploadParams=${uploadParams})`);
	logger.debug(`<<< Exiting fileCreateByStream(key=${key},stream=${stream},options=${options})`);
  }

  async fileCreateByUrl(
    key: string,
    url: string,
    { fetchOptions: { buffer } = { buffer: false } },
  ): Promise<any> {
	const _start_fileCreateByUrl = Date.now();
    try {
      const response = await axios.get(url, {
        ...getFilteredAgents({ url, source: OperationSource.PLUGINS }),
        responseType: buffer ? 'arraybuffer' : 'stream',
        maxContentLength: NC_ATTACHMENT_FIELD_SIZE,
      });
      const uploadParams: PutObjectRequest = {
        ...this.defaultParams,
        Body: response.data,
        Key: key,
        ContentType: response.headers['content-type'] as string,
      };

	logger.debug(`fileCreateByUrl(key=${key},url=${url}): response → ${response}`);
      const data = await this.upload(uploadParams);
      return {
        url: data,
        data: response.data,
      };
    } catch (error) {
	logger.debug(`>>> Entering fileCreateByUrl(key=${key},url=${url})`);
      NcError._.storageFileCreateError(
        `Failed to create file from URL: ${error.message}`,
      );
    }
  }

  public async getSignedUrl(
    key,
    expiresInSeconds = 7200,
    pathParameters?: { [key: string]: string },
  ) {
	logger.debug(`>>> Entering getSignedUrl(key=${key},expiresInSeconds=${expiresInSeconds},pathParameters=${pathParameters})`);
    try {
      const command = new GetObjectCommand({
        Key: this.patchKey(key),
        Bucket: this.input.bucket,
        ...pathParameters,
      });
      return await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
      });
    } catch (error) {
      NcError._.storageFileReadError(
        `Failed to generate signed URL: ${error.message}`,
      );
	logger.debug(`<<< Exiting getSignedUrl(key=${key},expiresInSeconds=${expiresInSeconds},pathParameters=${pathParameters})`);
    }
  }

  protected async upload(uploadParams: PutObjectCommandInput): Promise<any> {
    try {
      const upload = new Upload({
        client: this.s3Client,
        params: {
          ACL: 'public-read',
          ...uploadParams,
        },
      });

      const data = await upload.done();
	logger.debug(`upload(uploadParams=${uploadParams}): data → ${data}`);

      return this.patchUploadReturnKey(data.Location);
    } catch (error) {
      NcError._.storageFileCreateError(error.message);
    }
  }

  async fileReadByStream(key: string): Promise<Readable> {
    try {
      const command = new GetObjectCommand({
        Key: this.patchKey(key),
        Bucket: this.input.bucket,
      });

	const _start_fileReadByStream = Date.now();
	logger.debug(`fileReadByStream(key=${key}): command → ${command}`);
      const { Body } = await this.s3Client.send(command);

      const stream = Body as Readable;

      // Handle any stream errors that occur during reading
      stream.on('error', (error) => {
		logger.debug(`>>> Entering fileReadByStream(key=${key})`);
		logger.debug(`<<< Exiting fileReadByStream(key=${key})`);
        NcError._.storageFileStreamError(error.message);
      });

	logger.info(`fileReadByStream(key=${key}): API call took ${Date.now() - _start_fileReadByStream} ms`);
      return stream;
    } catch (error) {
      NcError._.storageFileStreamError(error.message);
    }
  }

  public async getDirectoryList(prefix: string): Promise<string[]> {
    try {
      const response = await this.s3Client.listObjectsV2({
        Prefix: prefix,
        Bucket: this.input.bucket,
      });

	logger.debug(`getDirectoryList(prefix=${prefix}): response → ${response}`);
      return response.Contents.map((content) => {
	logger.debug(`>>> Entering getDirectoryList(prefix=${prefix})`);
        return path.basename(content.Key);
      });
    } catch (error) {
	logger.error(`Exception in getDirectoryList(prefix=${prefix}): ${(error as Error).message}`, error);
      NcError._.storageFileReadError(
        `Failed to list directory: ${error.message}`,
      );
    }
  }

  public async fileDelete(key: string): Promise<any> {
    try {
      await this.s3Client.deleteObject({
        Key: this.patchKey(key),
        Bucket: this.input.bucket,
      });
	logger.debug(`>>> Entering fileDelete(key=${key})`);
	logger.debug(`<<< Exiting fileDelete(key=${key})`);
      return true;
    } catch (error) {
      NcError._.storageFileDeleteError(error.message);
    }
  }

  public async scanFiles(globPattern: string): Promise<Readable> {
    // remove all dots from the glob pattern
    globPattern = globPattern.replace(/\./g, '');

    // remove the leading slash
    globPattern = globPattern.replace(/^\//, '');

    // make sure pattern starts with nc/uploads/
    if (!globPattern.startsWith('nc/uploads/')) {
	logger.debug(`>>> Entering scanFiles(globPattern=${globPattern})`);
      globPattern = `nc/uploads/${globPattern}`;
    }

    // S3 does not support glob so remove *
    globPattern = globPattern.replace(/\*/g, '');

    const stream = new Readable({
      read() {},
    });

    stream.setEncoding('utf8');

    const listObjects = async (continuationToken?: string) => {
      try {
		logger.debug(`scanFiles(globPattern=${globPattern}): stream → ${stream}`);
        const response = await this.s3Client.listObjectsV2({
          Bucket: this.input.bucket,
          Prefix: globPattern,
          ...(continuationToken
            ? { ContinuationToken: continuationToken }
            : {}),
        });

        response.Contents.forEach((content) => {
          stream.push(content.Key);
        });

        if (response.IsTruncated) {
          await listObjects(response.NextContinuationToken);
        } else {
          stream.push(null);
        }
      } catch (error) {
		logger.error(`Exception in scanFiles(globPattern=${globPattern}): ${(error as Error).message}`, error);
        stream.destroy(error);
      }
    };

    listObjects().catch((error) => {
      stream.destroy(error);
    });

	logger.debug(`<<< Exiting scanFiles(globPattern=${globPattern})`);
    return stream;
  }

  getUploadedPath(path: string): { path?: string; url?: string } {
	logger.debug(`>>> Entering getUploadedPath(path=${path})`);
	logger.debug(`<<< Exiting getUploadedPath(path=${path})`);
    return { path };
  }
}
