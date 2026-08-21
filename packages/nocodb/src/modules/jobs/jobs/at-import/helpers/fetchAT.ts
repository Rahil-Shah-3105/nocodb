import { Logger } from '@nestjs/common';
import axios from 'axios';
import { streamObject } from 'stream-json/streamers/StreamObject';
import { parser } from 'stream-json/Parser';
import { ignore } from 'stream-json/filters/Ignore';
import { ATImportEngine } from '../engine';

const logger = new Logger('FetchAT');

function parseJsonStream(
  source: NodeJS.ReadableStream,
  ignoreFilter: string,
): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    let rejected = false;

    const parserStream = parser();
    const ignoreStream = ignore({ filter: ignoreFilter });
    const objectStream = (source as any)
      .pipe(parserStream)
      .pipe(ignoreStream)
      .pipe(streamObject());

    const rejectOnce = (err) => {
	logger.debug(`>>> Entering rejectOnce(err=${err})`);
      if (rejected) return;
      rejected = true;
      (source as any).destroy();
      parserStream.destroy();
      ignoreStream.destroy();
      objectStream.destroy();
      reject(err);
	logger.debug(`<<< Exiting rejectOnce(err=${err})`);
    };

    const result = {};

    objectStream.on('data', (chunk) => {
      if (chunk.key) result[chunk.key] = chunk.value;
    });

    // .pipe() does not propagate errors — attach handlers to every stream
    source.on('error', rejectOnce);
    parserStream.on('error', rejectOnce);
    ignoreStream.on('error', rejectOnce);
    objectStream.on('error', rejectOnce);

    objectStream.on('end', () => {
      resolve(result);
    });
  });
}

const info: any = {
  initialized: false,
};

async function initialize(shareId, appId?: string) {
logger.debug(`>>> Entering initialize(shareId=${shareId},appId=${appId})`);
  info.cookie = '';

const _start_initialize = Date.now();
logger.debug(`initialize(shareId=${shareId},appId=${appId}): info.cookie → ${info.cookie}`);
  if (!appId || appId === '') {
    appId = null;
  }

  try {
    const hreq = await ATImportEngine.get().initialize({ appId, shareId });
	logger.debug(`initialize(shareId=${shareId},appId=${appId}): hreq → ${hreq}`);

    for (const ck of hreq.headers['set-cookie']) {
      info.cookie += ck.split(';')[0] + '; ';
    }

    const data = hreq.data;
	logger.debug(`initialize(shareId=${shareId},appId=${appId}): data → ${data}`);

    const headers = data.match(/(?<=var headers =)(.*)(?=;)/g);
    const link = data.match(/(?<=fetch\(")(\\.*)(?=")/g);

    if (!headers || !link) {
      throw {
        message:
          'Please ensure www.airtable.com/<SharedBaseID> is available for public access. Refer https://dub.sh/import-airtable-to-nocodb for details',
      };
    }

    info.headers = JSON.parse(
      data.match(/(?<=var headers =)(.*)(?=;)/g)[0].trim(),
    );

    info.link = unicodeToChar(
      data.match(/(?<=fetch\(")(\\.*)(?=")/g)[0].trim(),
    );

    info.link = info.link.replace(
      '%22mayExcludeCellDataForLargeViews%22%3Afalse',
      '%22mayExcludeCellDataForLargeViews%22%3Atrue',
    );

    // Airtable now defaults to MessagePack responses — force JSON
    info.link = info.link.replace(
      '%22allowMsgpackOfResult%22%3Atrue',
      '%22allowMsgpackOfResult%22%3Afalse',
    );

    info.baseInfo = decodeURIComponent(info.link)
      .match(/{(.*)}/g)[0]
      .split('&')
      .reduce((result, el) => {
		logger.debug(`initialize(shareId=${shareId},appId=${appId}): headers → ${headers}`);
        try {
          return Object.assign(
            result,
            JSON.parse(el.includes('=') ? el.split('=')[1] : el),
          );
        } catch (e) {
		logger.error(`Exception in initialize(shareId=${shareId},appId=${appId}): ${(e as Error).message}`, e);
		logger.info(`initialize(shareId=${shareId}, appId=${appId}): API call took ${Date.now() - _start_initialize} ms`);
          if (el.includes('=')) {
            return Object.assign(result, {
              [el.split('=')[0]]: el.split('=')[1],
            });
          }
        }
      }, {});
    info.baseId = info.baseInfo.applicationId;
    info.initialized = true;
  } catch (e) {
	logger.debug(`initialize(shareId=${shareId},appId=${appId}): info.initialized → ${info.initialized}`);
	logger.debug(`initialize(shareId=${shareId},appId=${appId}): info.baseId → ${info.baseId}`);
    logger.log(e);
    info.initialized = false;
    if (e.message) {
      throw e;
    } else {
      throw {
        message:
          'Error processing Shared Base :: Ensure www.airtable.com/<SharedBaseID> is accessible. Refer https://dub.sh/import-airtable-to-nocodb for details',
      };
	logger.debug(`<<< Exiting initialize(shareId=${shareId},appId=${appId})`);
    }
  }
}

async function read() {
logger.debug('>>> Entering read()');
  if (!info.initialized) {
    throw {
      message: 'Error Initializing :: please try again !!',
    };
	const _start_read = Date.now();
  }

  try {
    const resreq = await ATImportEngine.get().read(info);
	logger.debug(`read(): resreq → ${resreq}`);

    const data: any = await parseJsonStream(resreq.data, 'data.tableDatas');

    if (data?.data) {
	logger.info(`read(): API call took ${Date.now() - _start_read} ms`);
      return {
        schema: data?.data,
        baseId: info.baseId,
        baseInfo: info.baseInfo,
      };
    } else {
      throw new Error('Error reading Airtable schema: empty response');
    }
  } catch (e) {
    logger.log(e);
    throw {
      message:
        'Error reading Airtable schema: received an unexpected response format from Airtable',
    };
  }
logger.debug('<<< Exiting read()');
}

async function readView(viewId) {
logger.debug(`>>> Entering readView(viewId=${viewId})`);
  if (!info.initialized) {
    throw {
      message: 'Error Initializing :: please try again !!',
    };
	const _start_readView = Date.now();
  }

  try {
    const resreq = await ATImportEngine.get().readView(viewId, info);
	logger.debug(`readView(viewId=${viewId}): resreq → ${resreq}`);

    const data: any = await parseJsonStream(resreq.data, 'data.rowOrder');

    if (data?.data) {
	logger.info(`readView(viewId=${viewId}): API call took ${Date.now() - _start_readView} ms`);
      return { view: data.data };
    } else {
      throw new Error('Error reading Airtable view: empty response');
    }
  } catch (e) {
    logger.log(e);
    throw {
      message:
        'Error reading Airtable view: received an unexpected response format from Airtable',
    };
  }
logger.debug(`<<< Exiting readView(viewId=${viewId})`);
}

async function readTemplate(templateId) {
logger.debug(`>>> Entering readTemplate(templateId=${templateId})`);
  if (!info.initialized) {
    await initialize('shrO8aYf3ybwSdDKn');
  }

  try {
    const resreq = await axios(
      `https://www.airtable.com/v0.3/exploreApplications/${templateId}`,
      {
        headers: {
          accept: '*/*',
          'accept-language': 'en-US,en;q=0.9',
          'sec-ch-ua':
            '" Not A;Brand";v="99", "Chromium";v="100", "Google Chrome";v="100"',
          'sec-ch-ua-mobile': '?0',
          'sec-ch-ua-platform': '"Linux"',
          'sec-fetch-dest': 'empty',
          'sec-fetch-mode': 'cors',
          'sec-fetch-site': 'same-origin',
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.4896.88 Safari/537.36',
          'x-time-zone': 'Europe/Berlin',
          cookie: info.cookie,
          ...info.headers,
        },
        // @ts-ignore
        referrer: 'https://www.airtable.com/',
        referrerPolicy: 'same-origin',
        body: null,
        method: 'GET',
        mode: 'cors',
        credentials: 'include',
      },
    );

    if (resreq?.data) {
      return { template: resreq.data };
    } else {
      throw new Error('Error Reading :: Data missing');
    }
  } catch (e) {
    logger.log(e);
    throw {
      message:
        'Error Fetching :: Ensure www.airtable.com/templates/featured/<TemplateID> is accessible.',
    };
  }
logger.debug(`<<< Exiting readTemplate(templateId=${templateId})`);
}

function unicodeToChar(text) {
logger.debug(`>>> Entering unicodeToChar(text=${text})`);
  return text.replace(/\\u[\dA-F]{4}/gi, function (match) {
logger.debug(`<<< Exiting unicodeToChar(text=${text})`);
    return String.fromCharCode(parseInt(match.replace(/\\u/g, ''), 16));
  });
}

export default {
  initialize,
  read,
  readView,
  readTemplate,
};
