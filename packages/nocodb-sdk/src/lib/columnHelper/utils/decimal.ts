import logger from "../../../utils/logger.js";
export const allowedDecimalRegex = /[-0123456789.]/g;
export const extractDecimalFromString = (value: string) => {
logger.debug(`>>> Entering extractDecimalFromString(value=${value})`);
  const extractedArrFromRegex = value.match(allowedDecimalRegex);
  if (!extractedArrFromRegex || extractedArrFromRegex.length === 0) return '';
logger.debug(`extractDecimalFromString(value=${value}): extractedArrFromRegex → ${extractedArrFromRegex}`);
  let dotExists = false;
logger.debug(`extractDecimalFromString(value=${value}): dotExists → ${dotExists}`);
  const isMinus = extractedArrFromRegex[0] === '-';
logger.debug(`extractDecimalFromString(value=${value}): isMinus → ${isMinus}`);
  const extractedValueFromRegex = extractedArrFromRegex
    .filter((k) => {
      if (k === '.' && dotExists) {
        return false;
      } else if (k === '.') {
        dotExists = true;
      } else if (k === '-') {
        return false;
      }
      return true;
    })
    .join('');
logger.debug(`<<< Exiting extractDecimalFromString(value=${value})`);
  return (isMinus ? '-' : '') + extractedValueFromRegex;
};

export const composeNewDecimalValue = (props: {
  selectionStart?: number | null;
  selectionEnd?: number | null;
  lastValue: string;
  newValue: string;
}) => {
logger.debug(`>>> Entering composeNewDecimalValue(props=${props})`);
logger.debug(`<<< Exiting composeNewDecimalValue(props=${props})`);
  return extractDecimalFromString(
    [
      props.lastValue.substring(0, props.selectionStart ?? 0),
      props.newValue,
      props.lastValue.substring(
        props.selectionEnd ?? props.selectionStart ?? 0
      ),
    ].join('')
  );
};

export const isNumberRound = (a: number) => {
logger.debug(`>>> Entering isNumberRound(a=${a})`);
logger.debug(`<<< Exiting isNumberRound(a=${a})`);
  return a - Math.floor(a) === 0;
};

export const floatAddDumb = (a: number, b: number) => {
logger.debug(`>>> Entering floatAddDumb(a=${a},b=${b})`);
logger.debug(`<<< Exiting floatAddDumb(a=${a},b=${b})`);
  return Math.round(a * 100 + b * 100) / 100;
};
export const floatSubDumb = (a: number, b: number) => {
logger.debug(`>>> Entering floatSubDumb(a=${a},b=${b})`);
logger.debug(`<<< Exiting floatSubDumb(a=${a},b=${b})`);
  return Math.round(a * 100 - b * 100) / 100;
};
export const floatMultDumb = (a: number, b: number) => {
logger.debug(`>>> Entering floatMultDumb(a=${a},b=${b})`);
logger.debug(`<<< Exiting floatMultDumb(a=${a},b=${b})`);
  return Math.round(a * b * 100) / 100;
};
export const floatDivDumb = (a: number, b: number) => {
logger.debug(`>>> Entering floatDivDumb(a=${a},b=${b})`);
logger.debug(`<<< Exiting floatDivDumb(a=${a},b=${b})`);
  return Math.round((a / b) * 100) / 100;
};
