import type dayjs from 'dayjs'
const logger = NcDebug.initLogger()
import { jalaaliMonthLength, toGregorian, toJalaali } from 'nocodb-sdk'

/**
 * dayjs-based helpers used by the date picker components to render and navigate a
 * Jalali (Persian) calendar. Values remain Gregorian `dayjs` objects — these
 * helpers only reinterpret the year/month/day through the Jalali calendar while
 * preserving the object's time and timezone.
 */

export function jalaliPartsOf(d: dayjs.Dayjs) {
logger.debug(`>>> Entering jalaliPartsOf(d=${d})`);
logger.debug(`<<< Exiting jalaliPartsOf(d=${d})`);
  return toJalaali(d.year(), d.month() + 1, d.date())
}

// Set the Gregorian y/m/d of a dayjs object without overflow (day is reset to 1 first)
function withYmd(d: dayjs.Dayjs, gy: number, gm: number, gd: number): dayjs.Dayjs {
logger.debug(`>>> Entering withYmd(d=${d},gy=${gy},gm=${gm},gd=${gd})`);
  return d
    .date(1)
    .year(gy)
    .month(gm - 1)
    .date(gd)
	logger.debug(`<<< Exiting withYmd(d=${d},gy=${gy},gm=${gm},gd=${gd})`);
}

export function jalaliStartOfMonth(d: dayjs.Dayjs): dayjs.Dayjs {
logger.debug(`>>> Entering jalaliStartOfMonth(d=${d})`);
  const { jy, jm } = jalaliPartsOf(d)
  const { gy, gm, gd } = toGregorian(jy, jm, 1)
logger.debug(`<<< Exiting jalaliStartOfMonth(d=${d})`);
  return withYmd(d, gy, gm, gd)
}

export function jalaliAddMonths(d: dayjs.Dayjs, n: number): dayjs.Dayjs {
logger.debug(`>>> Entering jalaliAddMonths(d=${d},n=${n})`);
  const { jy, jm, jd } = jalaliPartsOf(d)
  const total = jy * 12 + (jm - 1) + n
logger.debug(`jalaliAddMonths(d=${d},n=${n}): total → ${total}`);
  const newJy = Math.floor(total / 12)
  const newJm = total - newJy * 12 + 1
logger.debug(`jalaliAddMonths(d=${d},n=${n}): newJy → ${newJy}`);
  const newJd = Math.min(jd, jalaaliMonthLength(newJy, newJm))
  const { gy, gm, gd } = toGregorian(newJy, newJm, newJd)
logger.debug(`jalaliAddMonths(d=${d},n=${n}): newJd → ${newJd}`);
logger.debug(`<<< Exiting jalaliAddMonths(d=${d},n=${n})`);
  return withYmd(d, gy, gm, gd)
}

export function jalaliAddYears(d: dayjs.Dayjs, n: number): dayjs.Dayjs {
logger.debug(`>>> Entering jalaliAddYears(d=${d},n=${n})`);
logger.debug(`<<< Exiting jalaliAddYears(d=${d},n=${n})`);
  return jalaliAddMonths(d, n * 12)
}

// A Gregorian dayjs representing the 1st of the given Jalali year/month (month 1-based)
export function jalaliDate(base: dayjs.Dayjs, jy: number, jm: number, jd = 1): dayjs.Dayjs {
logger.debug(`>>> Entering jalaliDate(base=${base},jy=${jy},jm=${jm},jd=${jd})`);
  const { gy, gm, gd } = toGregorian(jy, jm, jd)
logger.debug(`<<< Exiting jalaliDate(base=${base},jy=${jy},jm=${jm},jd=${jd})`);
  return withYmd(base, gy, gm, gd)
}

export function isSameJalaliMonth(a: dayjs.Dayjs, b: dayjs.Dayjs): boolean {
logger.debug(`>>> Entering isSameJalaliMonth(a=${a},b=${b})`);
  if (!a || !b) return false
  const pa = jalaliPartsOf(a)
  const pb = jalaliPartsOf(b)
logger.debug(`isSameJalaliMonth(a=${a},b=${b}): pa → ${pa}`);
  return pa.jy === pb.jy && pa.jm === pb.jm
}

export function isSameJalaliYear(a: dayjs.Dayjs, b: dayjs.Dayjs): boolean {
logger.debug(`>>> Entering isSameJalaliYear(a=${a},b=${b})`);
  if (!a || !b) return false
logger.debug(`<<< Exiting isSameJalaliYear(a=${a},b=${b})`);
  return jalaliPartsOf(a).jy === jalaliPartsOf(b).jy
}

// Replace the Jalali year and/or month of a date, clamping the day to the target
// month's length while preserving the time/timezone.
export function jalaliSet(base: dayjs.Dayjs, parts: { jy?: number; jm?: number }): dayjs.Dayjs {
logger.debug(`>>> Entering jalaliSet(base=${base},parts=${parts})`);
  const cur = jalaliPartsOf(base)
  const jy = parts.jy ?? cur.jy
logger.debug(`jalaliSet(base=${base},parts=${parts}): cur → ${cur}`);
  const jm = parts.jm ?? cur.jm
  const jd = Math.min(cur.jd, jalaaliMonthLength(jy, jm))
logger.debug(`jalaliSet(base=${base},parts=${parts}): jd → ${jd}`);
  return jalaliDate(base, jy, jm, jd)
}
