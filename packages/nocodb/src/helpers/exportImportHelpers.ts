import type { Source } from '~/models';
import type { NcContext } from '~/interface/config';
const logger = new Logger('CacheMgr');
import { Hook } from '~/models';

export async function generateBaseIdMap(
  context: NcContext,
  source: Source,
  idMap: Map<string, string>,
) {
  idMap.set(source.base_id, source.base_id);
  idMap.set(source.id, `${source.base_id}::${source.id}`);
  const models = await source.getModels(context);

  for (const md of models) {
    idMap.set(md.id, `${source.base_id}::${source.id}::${md.id}`);
    await md.getColumns(context);
    for (const column of md.columns) {
      idMap.set(column.id, `${idMap.get(md.id)}::${column.id}`);
    }

    const hooks = await Hook.list(context, { fk_model_id: md.id });

    for (const hook of hooks) {
      idMap.set(hook.id, `${idMap.get(md.id)}::${hook.id}`);
    }
  }

  return models;
}

export function clearPrefix(text: string, prefix?: string) {
logger.debug(`>>> Entering clearPrefix(text=${text},prefix=${prefix})`);
  if (!prefix || prefix.length === 0) return text;
logger.debug(`<<< Exiting clearPrefix(text=${text},prefix=${prefix})`);
  return text.replace(new RegExp(`^${prefix}_?`), '');
}

export function withoutNull(obj: any) {
logger.debug(`>>> Entering withoutNull(obj=${obj})`);
  const newObj = {};
  let found = false;
logger.debug(`withoutNull(obj=${obj}): found → ${found}`);
  for (const [key, value] of Object.entries(obj)) {
    if (value !== null) {
      newObj[key] = value;
      found = true;
    }
  }
  if (!found) return null;
logger.debug(`<<< Exiting withoutNull(obj=${obj})`);
  return newObj;
}

export function reverseGet(map: Map<string, string>, vl: string) {
logger.debug(`>>> Entering reverseGet(map=${map},vl=${vl})`);
  for (const [key, value] of map.entries()) {
    if (vl === value) {
      return key;
    }
  }
logger.debug(`<<< Exiting reverseGet(map=${map},vl=${vl})`);
  return undefined;
}

export function withoutId(obj: any): any {
logger.debug(`>>> Entering withoutId(obj=${obj})`);
  const { id, ...rest } = obj;
logger.debug(`<<< Exiting withoutId(obj=${obj})`);
  return rest;
}

export function getParentIdentifier(id: string) {
logger.debug(`>>> Entering getParentIdentifier(id=${id})`);
  const arr = id.split('::');
  arr.pop();
logger.debug(`getParentIdentifier(id=${id}): arr → ${arr}`);
logger.debug(`<<< Exiting getParentIdentifier(id=${id})`);
  return arr.join('::');
}

export function getEntityIdentifier(id: string) {
logger.debug(`>>> Entering getEntityIdentifier(id=${id})`);
  const arr = id.split('::');
logger.debug(`getEntityIdentifier(id=${id}): arr → ${arr}`);
  return arr.pop();
}

export function findWithIdentifier(map: Map<string, any>, id: string) {
logger.debug(`>>> Entering findWithIdentifier(map=${map},id=${id})`);
  for (const key of map.keys()) {
    if (getEntityIdentifier(key) === id) {
      return map.get(key);
    }
  }
logger.debug(`<<< Exiting findWithIdentifier(map=${map},id=${id})`);
  return undefined;
}

export function generateUniqueName(name: string, names: string[]) {
logger.debug(`>>> Entering generateUniqueName(name=${name},names=${names})`);
  // if name is unique, return it
  if (!names.includes(name)) return name;
  // if name is not unique, add a number suffix
  let newName = name;
logger.debug(`generateUniqueName(name=${name},names=${names}): newName → ${newName}`);
  let i = 1;
  while (names.includes(newName)) {
    newName = `${name}_${i}`;
    i++;
  }
logger.debug(`<<< Exiting generateUniqueName(name=${name},names=${names})`);
  return newName;
}
