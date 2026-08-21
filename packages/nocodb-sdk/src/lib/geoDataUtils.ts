import logger from "../utils/logger.js";
export const convertGeoNumberToString = (val: number) => {
logger.debug(`>>> Entering convertGeoNumberToString(val=${val})`);
logger.debug(`<<< Exiting convertGeoNumberToString(val=${val})`);
  return val.toFixed(10).replace(/\.0+$|(\.[^0]*)0+$/, '$1');
};

export const latLongToJoinedString = (lat: number, long: number) =>
  [lat, long].map((k) => convertGeoNumberToString(k)).join(';');
