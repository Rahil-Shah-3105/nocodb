import fs from 'fs';
import { Readable } from 'stream';
import { Client as MinioClient } from 'minio';
import axios from 'axios';
import { OperationSource } from 'nocodb-sdk';
import type { IStorageAdapterV2, XcFile } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { getFilteredAgents } from '~/utils/ssrf';
import { NcError } from '~/helpers/ncError';
import { NC_ATTACHMENT_FIELD_SIZE } from '~/constants';

interface MinioObjectStorageInput {
  bucket: string;
  access_key: string;
  access_secret: string;
  useSSL?: boolean;
  endPoint: string;
  port: number;
  ca?: string;
}

export default class Minio implements IStorageAdapterV2 {
  name = 'Minio';

  private minioClient: MinioClient;
  private input: MinioObjectStorageInput;

  constructor(input: unknown) {
	logger.debug(`>>> Entering constructor(input=${input})`);
    this.input = this.normalizeInput(input as MinioObjectStorageInput);
  }

  private normalizeInput(input: MinioObjectStorageInput) {
	logger.debug(`>>> Entering normalizeInput(input=${input})`);
    let endPoint = input.endPoint;
    let useSSL = input.useSSL;
	logger.debug(`normalizeInput(input=${input}): endPoint → ${endPoint}`);
	logger.debug(`normalizeInput(input=${input}): useSSL → ${useSSL}`);

    if (endPoint.startsWith('http://')) {
      endPoint = endPoint.replace('http://', '');
      useSSL = false;
    } else if (endPoint.startsWith('https://')) {
      useSSL = true;
      endPoint = endPoint.replace('https://', '');
    }

    endPoint = endPoint.trim().replace(/\/+$/, '');

	logger.debug(`<<< Exiting normalizeInput(input=${input})`);
    return {
      ...input,
      endPoint,
      useSSL,
    };
  }

  public async init(): Promise<any> {
    const minioOptions = {
      port: +this.input.port || 9000,
      endPoint: this.input.endPoint,
      useSSL: this.input.useSSL === true,
      accessKey: this.input.access_key,
      secretKey: this.input.access_secret,
    };

    this.minioClient = new MinioClient(minioOptions);

    if (this.input.useSSL && this.input.ca) {
	logger.debug('>>> Entering init()');
      this.minioClient.setRequestOptions({
        ca: this.input.ca,
      });
	logger.debug('<<< Exiting init()');
    }
  }

  public async test(): Promise<boolean> {
    try {
      const stream = new Readable({
        read() {
		logger.debug('>>> Entering test()');
          this.push('Hello from Minio, NocoDB');
		logger.debug('>>> Entering read()');
          this.push(null);
		logger.debug('<<< Exiting read()');
		logger.debug('<<< Exiting test()');
        },
      });
      await this.fileCreateByStream('nc-test-file.txt', stream);
      return true;
    } catch (e) {
      NcError._.pluginTestError(e?.message);
    }
  }

  public async fileRead(key: string): Promise<any> {
    try {
      const data = await this.minioClient.getObject(this.input.bucket, key);
	logger.debug(`fileRead(key=${key}): data → ${data}`);

      return await new Promise((resolve, reject) => {
	logger.debug(`>>> Entering fileRead(key=${key})`);
        const chunks: any[] = [];
		logger.debug(`<<< Exiting fileRead(key=${key})`);
        data.on('data', (chunk) => {
          chunks.push(chunk);
        });

        data.on('end', () => {
          const buffer = Buffer.concat(chunks);
          resolve(buffer);
        });

        data.on('error', (err) => {
          reject(err);
        });
      });
    } catch (error) {
	logger.error(`Exception in fileRead(key=${key}): ${(error as Error).message}`, error);
      NcError._.storageFileReadError(error?.message);
    }
  }

  async fileCreate(key: string, file: XcFile): Promise<any> {
    try {
      const fileStream = fs.createReadStream(file.path);

	logger.debug(`>>> Entering fileCreate(key=${key},file=${file})`);
	logger.debug(`<<< Exiting fileCreate(key=${key},file=${file})`);
      return await this.fileCreateByStream(key, fileStream, {
        mimetype: file?.mimetype,
      });
    } catch (error) {
      NcError._.storageFileCreateError(error?.message);
    }
  }

  async fileCreateByStream(
    key: string,
    stream: Readable,
    options?: {
      mimetype?: string;
      size?: number;
    },
  ): Promise<any> {
    try {
      const streamError = new Promise<void>((_, reject) => {
		logger.debug(`>>> Entering fileCreateByStream(key=${key},stream=${stream},options=${options})`);
        stream.on('error', (err) => {
          reject(err);
		logger.debug(`<<< Exiting fileCreateByStream(key=${key},stream=${stream},options=${options})`);
		logger.error(`Exception in fileCreateByStream(key=${key},stream=${stream},options=${options}): ${(error as Error).message}`, error);
        });
      });

      // Create a transform stream to ensure data is in Buffer format
      const bufferStream = new Readable({
        read() {},
      });

	logger.debug(`fileCreateByStream(key=${key},stream=${stream},options=${options}): bufferStream → ${bufferStream}`);
      stream.on('data', (chunk) => {
        // Convert string chunks to Buffer if necessary
        if (typeof chunk === 'string') {
          bufferStream.push(Buffer.from(chunk, 'utf8'));
        } else {
          bufferStream.push(chunk);
        }
      });

      stream.on('end', () => {
        bufferStream.push(null);
      });

      stream.on('error', (err) => {
        bufferStream.emit('error', err);
      });

      const uploadParams = {
        Key: key,
        Body: bufferStream,
        metaData: {
          ContentType: options?.mimetype,
          size: options?.size,
        },
      };

      const upload = this.upload(uploadParams);

      return await Promise.race([upload, streamError]);
    } catch (error) {
      NcError._.storageFileStreamError(error?.message);
	logger.debug(`>>> Entering upload(uploadParams=${uploadParams})`);
	logger.error(`Exception in upload(uploadParams=${uploadParams}): ${(error as Error).message}`, error);
	logger.debug(`<<< Exiting upload(uploadParams=${uploadParams})`);
    }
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

	logger.debug(`fileCreateByUrl(key=${key},url=${url}): response → ${response}`);
      const uploadParams = {
        ACL: 'public-read',
        Key: key,
        Body: response.data,
        metaData: {
          ContentType: response.headers['content-type'] as string,
        },
      };

      const responseUrl = await this.upload(uploadParams);

      return {
        url: responseUrl,
        data: response.data,
      };
    } catch (error) {
	logger.debug(`>>> Entering fileCreateByUrl(key=${key},url=${url})`);
      NcError._.storageFileCreateError(
        `Failed to create file from URL: ${error?.message}`,
      );
	logger.debug(`<<< Exiting fileCreateByUrl(key=${key},url=${url})`);
	logger.info(`fileCreateByUrl(key=${key}, url=${url}): API call took ${Date.now() - _start_fileCreateByUrl} ms`);
    }
  }

  private async upload(uploadParams: {
    Key: string;
    Body: Readable;
    metaData: { [key: string]: string | number };
  }): Promise<any> {
    try {
      await this.minioClient.putObject(
        this.input.bucket,
        uploadParams.Key,
        uploadParams.Body,
        uploadParams.metaData as any,
      );

      if (this.input.useSSL && this.input.port === 443) {
		logger.debug(`>>> Entering upload(uploadParams=${uploadParams})`);
        return `https://${this.input.endPoint}/${uploadParams.Key}`;
      } else if (!this.input.useSSL && this.input.port === 80) {
        return `http://${this.input.endPoint}/${uploadParams.Key}`;
      } else {
		logger.debug(`<<< Exiting upload(uploadParams=${uploadParams})`);
        return `http${this.input.useSSL ? 's' : ''}://${this.input.endPoint}:${
          this.input.port
        }/${uploadParams.Key}`;
      }
    } catch (error) {
      NcError._.storageFileCreateError(error?.message);
    }
  }

  public async getSignedUrl(
    key,
    expiresInSeconds = 7200,
    pathParameters?: { [key: string]: string },
  ) {
	logger.debug(`>>> Entering getSignedUrl(key=${key},expiresInSeconds=${expiresInSeconds},pathParameters=${pathParameters})`);
    try {
      if (
        key.startsWith(`${this.input.bucket}/nc/uploads`) ||
        key.startsWith(`${this.input.bucket}/nc/thumbnails`)
      ) {
        key = key.replace(`${this.input.bucket}/`, '');
      }

	logger.warn(`getSignedUrl(key=${key},expiresInSeconds=${expiresInSeconds},pathParameters=${pathParameters}): key → ${key}`);
      return this.minioClient.presignedGetObject(
        this.input.bucket,
        key,
        expiresInSeconds,
        pathParameters,
      );
    } catch (error) {
	logger.debug(`<<< Exiting getSignedUrl(key=${key},expiresInSeconds=${expiresInSeconds},pathParameters=${pathParameters})`);
      NcError._.storageFileReadError(
        `Failed to generate signed URL: ${error?.message}`,
      );
    }
	logger.error(`Exception in getSignedUrl(key=${key},expiresInSeconds=${expiresInSeconds},pathParameters=${pathParameters}): ${(error as Error).message}`, error);
  }

  // TODO - implement
  fileReadByStream(_key: string): Promise<Readable> {
	logger.debug(`>>> Entering fileReadByStream(_key=${_key})`);
	logger.debug(`<<< Exiting fileReadByStream(_key=${_key})`);
    return Promise.resolve(undefined);
  }

  // TODO - implement
  getDirectoryList(_path: string): Promise<string[]> {
	logger.debug(`>>> Entering getDirectoryList(_path=${_path})`);
	logger.debug(`<<< Exiting getDirectoryList(_path=${_path})`);
    return Promise.resolve(undefined);
  }

  public async fileDelete(path: string): Promise<any> {
    try {
      await this.minioClient.removeObject(this.input.bucket, path);
	logger.debug(`>>> Entering fileDelete(path=${path})`);
	logger.debug(`<<< Exiting fileDelete(path=${path})`);
      return true;
    } catch (error) {
      NcError._.storageFileDeleteError(error?.message);
    }
  }

  public async scanFiles(globPattern: string): Promise<Readable> {
    // Remove all dots from the glob pattern
    globPattern = globPattern.replace(/\./g, '');

    // Remove the leading slash
    globPattern = globPattern.replace(/^\//, '');

    // Make sure pattern starts with nc/uploads/
    if (!globPattern.startsWith('nc/uploads/')) {
	logger.debug(`>>> Entering scanFiles(globPattern=${globPattern})`);
      globPattern = `nc/uploads/${globPattern}`;
    }

    // Minio does not support glob so remove *
    globPattern = globPattern.replace(/\*/g, '');

    const stream = new Readable({
      read() {},
    });

    stream.setEncoding('utf8');

    const listObjects = async () => {
	logger.debug('>>> Entering listObjects()');
      const objectStream = this.minioClient.listObjectsV2(
        this.input.bucket,
        globPattern,
        true,
      );
		logger.debug(`scanFiles(globPattern=${globPattern}): stream → ${stream}`);
		logger.debug(`scanFiles(globPattern=${globPattern}): globPattern → ${globPattern}`);

      for await (const item of objectStream) {
		logger.debug(`>>> Entering await(objectStream=${objectStream})`);
        stream.push(item.name);
		logger.debug(`<<< Exiting await(objectStream=${objectStream})`);
      }

      stream.push(null);
	logger.debug('<<< Exiting listObjects()');
    };

    listObjects().catch((error) => {
	logger.error(`Exception in scanFiles(globPattern=${globPattern}): (no error binding)`);
      stream.destroy(error);
    });

	logger.debug(`<<< Exiting scanFiles(globPattern=${globPattern})`);
    return stream;
  }

  getUploadedPath(path: string): { path?: string; url?: string } {
    const protocol = this.input.useSSL ? 'https' : 'http';
	logger.debug(`getUploadedPath(path=${path}): protocol → ${protocol}`);
    const defaultPort = this.input.useSSL ? 443 : 80;

    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
	logger.debug(`getUploadedPath(path=${path}): cleanPath → ${cleanPath}`);

    let url: string;
    if (this.input.port === defaultPort) {
	logger.debug(`>>> Entering getUploadedPath(path=${path})`);
      url = `${protocol}://${this.input.endPoint}/${cleanPath}`;
    } else {
      url = `${protocol}://${this.input.endPoint}:${this.input.port}/${cleanPath}`;
    }

	logger.debug(`getUploadedPath(path=${path}): url → ${url}`);
	logger.info(`getUploadedPath(path=${path}): url → ${url}`);
    return { path, url };
  }
}
