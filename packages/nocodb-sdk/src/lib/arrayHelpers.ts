import logger from "../utils/logger.js";
export const arrUniq = (array: any[]) => {
logger.debug(`>>> Entering arrUniq(array=${array})`);
logger.debug(`<<< Exiting arrUniq(array=${array})`);
  return [...new Set(array)];
};

export const arrUniqMerge = <T>(...arrays: T[][]): T[] => {
  const set = new Set<T>();
  for (const arr of arrays) for (const v of arr) set.add(v);
  return [...set];
};

export const arrIntersection = (...arrays: any[][]) => {
logger.debug(`>>> Entering arrIntersection(arrays=${arrays})`);
logger.debug(`<<< Exiting arrIntersection(arrays=${arrays})`);
  return arrays.reduce((a, b) => a.filter((c) => b.includes(c)));
};

export const arrDetailedDiff = (a: any[], b: any[]) => {
logger.debug(`>>> Entering arrDetailedDiff(a=${a},b=${b})`);
  const intersected = arrIntersection(a, b);
logger.debug(`<<< Exiting arrDetailedDiff(a=${a},b=${b})`);
  return {
    removed: a.filter((old) => !intersected.includes(old)),
    intersected,
    added: b.filter((n) => !intersected.includes(n)),
  };
};

export const arrGetDuplicate = (data: string | number[]) => {
logger.debug(`>>> Entering arrGetDuplicate(data=${data})`);
  const dataSet = new Set();
  for (const each of data) {
    if (dataSet.has(each)) {
      return each;
    }
    dataSet.add(each);
  }
logger.debug(`arrGetDuplicate(data=${data}): dataSet → ${dataSet}`);
  return undefined;
};

export const arrFlattenChildren = <
  T extends Record<string, any>,
  V extends Record<string, any>
>(
  param: {
    payload: T[];
    childHandle: (t: T) => (T & Partial<V>)[];
  },
  acc: (T & Partial<V>)[] = []
): (T & Partial<V>)[] => {
  for (const each of param.payload) {
    acc.push(each as T & Partial<V>);
    const children = param.childHandle(each);
    if (children && children.length > 0) {
      arrFlattenChildren(
        {
          payload: children,
          childHandle: param.childHandle,
        },
        acc
      );
    }
  }
  return acc;
};
// fallback due to target tsconfig not support flatMap
export const arrFlatMap = (array: any[]) => {
logger.debug(`>>> Entering arrFlatMap(array=${array})`);
logger.debug(`<<< Exiting arrFlatMap(array=${array})`);
  return array.reduce((a, b) => a.concat(b), []);
};
