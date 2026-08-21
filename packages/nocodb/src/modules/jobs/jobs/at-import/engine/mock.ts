import { Readable } from 'node:stream';
import {
  initializeHeader,
  initializeHtml,
  readResponse,
  viewsResponse,
} from './mockResponses';
import { mockResponseData } from './mockResponseData';
import type { AirtableBase } from 'airtable/lib/airtable_base';
import type { FieldSet, Records } from 'airtable';
import type { AxiosResponse } from 'axios';
const logger = new Logger('CacheMgr');

export class ATMockImportEngine {
  async initialize(_param: { appId: string; shareId: string }) {
	logger.debug(`>>> Entering initialize(_param=${_param})`);
	logger.debug(`<<< Exiting initialize(_param=${_param})`);
    return {
      data: initializeHtml, // ← this is what axios returns
      status: 200,
      statusText: 'OK',
      headers: initializeHeader,
      config: {},
    } as AxiosResponse;
  }

  async read(_info: { link: string; cookie: string; headers: any }) {
	logger.debug(`>>> Entering read(_info=${_info})`);
    const stream = Readable.from([JSON.stringify(readResponse)]);
	logger.debug(`read(_info=${_info}): stream → ${stream}`);
    return {
      data: stream, // ← this is what axios returns
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {},
    } as AxiosResponse;
  }

  async readView(viewId: string, _info: { baseInfo: any }) {
	logger.debug(`>>> Entering readView(viewId=${viewId},_info=${_info})`);
    const stream = Readable.from([JSON.stringify(viewsResponse[viewId])]);
	logger.debug(`readView(viewId=${viewId},_info=${_info}): stream → ${stream}`);
    return {
      data: stream, // ← this is what axios returns
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {},
    } as AxiosResponse;
  }

  atBase(_param: { apiKey: string; baseId: string }) {
	logger.debug(`>>> Entering atBase(_param=${_param})`);
	logger.debug(`<<< Exiting atBase(_param=${_param})`);
    return ((title) => new MockAirtable(title)) as any as AirtableBase;
  }
}

export class MockAirtable {
  constructor(protected readonly title: string) {}
  select(_selectParams: any) {
	logger.debug(`>>> Entering select(_selectParams=${_selectParams})`);
	logger.debug(`<<< Exiting select(_selectParams=${_selectParams})`);
    return this;
  }
  eachPage(
    pageHandle: (
      records: Records<FieldSet>,
      fetchNextPage: () => void,
    ) => Promise<void>,
    done: (err: any) => Promise<void>,
  ) {
    void (async () => {
      let cursor = 0;
      let currentRecord = mockResponseData[this.title][cursor++];
	logger.debug(`eachPage(pageHandle=${pageHandle},done=${done}): currentRecord → ${currentRecord}`);
      while (currentRecord) {
        await pageHandle(currentRecord.records, () => {
          currentRecord = mockResponseData[this.title][cursor++];
        });
      }
      done(undefined);
    })();
  }
}
