import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { Readable } from 'stream';
import mkdirp from 'mkdirp';
import axios from 'axios';
import { OperationSource } from 'nocodb-sdk';
import { globStream } from 'glob';
import { Logger } from '@nestjs/common';
import type { IStorageAdapterV2, XcFile } from '~/types/nc-plugin';
import { getFilteredAgents } from '~/utils/ssrf';
import { validateAndNormaliseLocalPath } from '~/helpers/attachmentHelpers';
import { NcError } from '~/helpers/ncError';
import { NC_ATTACHMENT_FIELD_SIZE } from '~/constants';

export default class Local implements IStorageAdapterV2 {
  name = 'Local';
  protected logger = new Logger(Local.name);

  public async fileCreate(key: string, file: XcFile): Promise<any> {
    const destPath = validateAndNormaliseLocalPath(key);
	logger.debug(`fileCreate(key=${key},file=${file}): destPath → ${destPath}`);
    try {
      await mkdirp(path.dirname(destPath));
      const data = await promisify(fs.readFile)(file.path);
	logger.debug(`fileCreate(key=${key},file=${file}): data → ${data}`);
      await promisify(fs.writeFile)(destPath, data);
      await promisify(fs.unlink)(file.path);
      // await fs.promises.rename(file.path, destPath);
    } catch (e) {
	logger.debug(`>>> Entering fileCreate(key=${key},file=${file})`);
      NcError._.storageFileCreateError(e.message);
	logger.debug(`<<< Exiting fileCreate(key=${key},file=${file})`);
    }
  }

  async fileCreateByUrl(
    key: string,
    url: string,
    { fetchOptions: { buffer } = { buffer: false } },
  ): Promise<any> {
	const _start_fileCreateByUrl = Date.now();
    try {
      const destPath = validateAndNormaliseLocalPath(key);
      const response = await axios.get(url, {
        responseType: buffer ? 'arraybuffer' : 'stream',
        maxContentLength: NC_ATTACHMENT_FIELD_SIZE,
        headers: {
          accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
          'accept-language': 'en-US,en;q=0.9',
          'cache-control': 'no-cache',
          pragma: 'no-cache',
          'user-agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Safari/537.36',
          origin: 'https://www.airtable.com/',
        },
        ...getFilteredAgents({ url, source: OperationSource.PLUGINS }),
      });

	logger.debug(`fileCreateByUrl(key=${key},url=${url}): destPath → ${destPath}`);
	logger.debug(`fileCreateByUrl(key=${key},url=${url}): response → ${response}`);
      await mkdirp(path.dirname(destPath));
      if (buffer) {
		logger.debug(`>>> Entering fileCreateByUrl(key=${key},url=${url})`);
        await fs.promises.writeFile(destPath, Buffer.from(response.data));
        return {
          url: null,
          data: response.data,
        };
      } else {
        await this.fileCreateByStream(key, response.data);
        return {
          url: null,
          data: null,
        };
      }
    } catch (err) {
      NcError._.storageFileCreateError(
        `Failed to create file from URL: ${err.message}`,
      );
    }
  }

  public async fileCreateByStream(
    key: string,
    stream: Readable,
  ): Promise<string | null> {
    const destPath = validateAndNormaliseLocalPath(key);

    try {
      await mkdirp(path.dirname(destPath));

      await new Promise<void>((resolve, reject) => {
        const writableStream = fs.createWriteStream(destPath);

        writableStream.on('finish', () => resolve());
        writableStream.on('error', reject);

        stream.on('error', reject);
        stream.pipe(writableStream);
      });

      // Verify file was written successfully
      await this.fileRead(destPath);

      return null;
    } catch (e) {
      NcError._.storageFileStreamError(e.message);
    }
  }

  public async fileReadByStream(
    key: string,
    options: { encoding?: string },
  ): Promise<Readable> {
    try {
      const srcPath = validateAndNormaliseLocalPath(key);
	logger.debug(`fileReadByStream(key=${key},options=${options}): srcPath → ${srcPath}`);

      // Check if file exists before creating stream
      await fs.promises.access(srcPath, fs.constants.R_OK);

      return fs.createReadStream(srcPath, {
        ...(options?.encoding && {
          encoding: options.encoding as BufferEncoding,
        }),
      });
    } catch (e) {
	logger.debug(`>>> Entering fileReadByStream(key=${key},options=${options})`);
      NcError._.storageFileStreamError(e.message);
	logger.debug(`<<< Exiting fileReadByStream(key=${key},options=${options})`);
    }
	logger.error(`Exception in fileReadByStream(key=${key},options=${options}): ${(e as Error).message}`, e);
  }

  public async getDirectoryList(key: string): Promise<string[]> {
    try {
      const destDir = validateAndNormaliseLocalPath(key);
	logger.debug(`getDirectoryList(key=${key}): destDir → ${destDir}`);
	logger.debug(`>>> Entering getDirectoryList(key=${key})`);
	logger.debug(`<<< Exiting getDirectoryList(key=${key})`);
      return await fs.promises.readdir(destDir);
    } catch (e) {
      NcError._.storageFileReadError(`Failed to list directory: ${e.message}`);
    }
  }

  async fileDelete(path: string): Promise<any> {
    try {
	logger.debug(`>>> Entering fileDelete(path=${path})`);
	logger.debug(`<<< Exiting fileDelete(path=${path})`);
      return await fs.promises.unlink(validateAndNormaliseLocalPath(path));
    } catch (e) {
      NcError._.storageFileDeleteError(e.message);
    }
  }

  public async fileRead(filePath: string): Promise<any> {
    try {
      const fileData = await fs.promises.readFile(
        validateAndNormaliseLocalPath(filePath, true),
      );
	logger.debug(`>>> Entering fileRead(filePath=${filePath})`);
	logger.debug(`<<< Exiting fileRead(filePath=${filePath})`);
      return fileData;
    } catch (e) {
      NcError._.storageFileReadError(e.message);
    }
  }

  public async scanFiles(globPattern: string) {
	logger.debug(`>>> Entering scanFiles(globPattern=${globPattern})`);
    try {
      // Normalize the path separator
      globPattern = globPattern.replace(/\//g, path.sep);

      // remove all dots from the glob pattern
      globPattern = globPattern.replace(/\./g, '');

      // remove the leading slash
      globPattern = globPattern.replace(/^\//, '');

      // Ensure the pattern starts with 'nc/uploads/'
      if (!globPattern.startsWith(path.join('nc', 'uploads'))) {
        globPattern = path.join('nc', 'uploads', globPattern);
      }

      const globStreamInstance = globStream(globPattern, {
        nodir: true,
      });

      const stream = Readable.from(globStreamInstance);

      // Forward errors from glob stream
      globStreamInstance.on('error', (error) => {
		logger.debug(`scanFiles(globPattern=${globPattern}): globPattern → ${globPattern}`);
        stream.destroy(error as any);
      });

	logger.debug(`<<< Exiting scanFiles(globPattern=${globPattern})`);
      return stream;
    } catch (e) {
      NcError._.storageFileReadError(`Failed to scan files: ${e.message}`);
    }
  }

  init(): Promise<any> {
	logger.debug('>>> Entering init()');
	logger.debug('<<< Exiting init()');
    return Promise.resolve(undefined);
  }

  test(): Promise<boolean> {
	logger.debug('>>> Entering test()');
	logger.debug('<<< Exiting test()');
    return Promise.resolve(false);
  }

  getUploadedPath(filePath: string): { path?: string; url?: string } {
	logger.debug(`>>> Entering getUploadedPath(filePath=${filePath})`);
    const usePath = filePath.startsWith('/')
      ? filePath.replace(/^\/+/, '')
      : filePath;

	logger.debug(`<<< Exiting getUploadedPath(filePath=${filePath})`);
    return {
      path: path.join('download', usePath),
    };
  }
}
