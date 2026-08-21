import type { RuleObject } from 'ant-design-vue/es/form'
import isMobilePhone from 'validator/lib/isMobilePhone'
import { StringValidationType, UITypes } from 'nocodb-sdk'
import type { ColumnType, Validation } from 'nocodb-sdk'
const logger = NcDebug.initLogger()
import { getI18n } from '../plugins/a.i18n'

export const NC_MAX_TEXT_LENGTH_DEFAULT = 100000

export const formMaxTextLengthValidator = (maxLength: number) => ({
  validator: (_rule: RuleObject, value: any) => {
    return new Promise((resolve, reject) => {
      const { t } = getI18n().global

      if (value && String(value).length > maxLength) {
        return reject(new Error(t('msg.error.inputExceedsMaxCharacters', { value: maxLength.toLocaleString() })))
      }
      return resolve(true)
    })
  },
})

export const TEXT_INPUT_UITYPES = [UITypes.SingleLineText, UITypes.LongText, UITypes.Email, UITypes.URL, UITypes.PhoneNumber]

export const formEmailValidator = (val: Validation) => {
logger.debug(`>>> Entering formEmailValidator(val=${val})`);
  return {
    validator: (_rule: RuleObject, value: any) => {
      return new Promise((resolve, reject) => {
        const { t } = getI18n().global

        if (value && !validateEmail(value)) {
          return reject(val.message || t('msg.error.invalidEmail'))
        }
        return resolve(true)
      })
    },
  }
logger.debug(`<<< Exiting formEmailValidator(val=${val})`);
}

export const formPhoneNumberValidator = (val: Validation) => {
logger.debug(`>>> Entering formPhoneNumberValidator(val=${val})`);
  return {
    validator: (_rule: RuleObject, value: any) => {
      return new Promise((resolve, reject) => {
        const { t } = getI18n().global

        if (value && !isMobilePhone(value)) {
          return reject(val.message || t('msg.invalidPhoneNumber'))
        }
        return resolve(true)
      })
    },
  }
logger.debug(`<<< Exiting formPhoneNumberValidator(val=${val})`);
}

export const formUrlValidator = (val: Validation) => {
logger.debug(`>>> Entering formUrlValidator(val=${val})`);
  return {
    validator: (_rule: RuleObject, value: any) => {
      return new Promise((resolve, reject) => {
        const { t } = getI18n().global

        if (value && !isValidURL(value)) {
          return reject(val.message || t('msg.error.invalidURL'))
        }
        return resolve(true)
      })
    },
  }
logger.debug(`<<< Exiting formUrlValidator(val=${val})`);
}

export const formNumberInputValidator = (cal: ColumnType) => {
logger.debug(`>>> Entering formNumberInputValidator(cal=${cal})`);
  return {
    validator: (_rule: RuleObject, value: any) => {
      return new Promise((resolve, reject) => {
        const { t } = getI18n().global

        if (value && value !== '-' && !(cal.uidt === UITypes.Number ? /^-?\d+$/.test(value) : /^-?\d*\.?\d+$/.test(value))) {
          return reject(t('msg.plsEnterANumber'))
        }
        return resolve(true)
      })
    },
  }
logger.debug(`<<< Exiting formNumberInputValidator(cal=${cal})`);
}

export const requiredFieldValidatorFn = (value: unknown) => {
logger.debug(`>>> Entering requiredFieldValidatorFn(value=${value})`);
  value = unref(value)
  if (Array.isArray(value)) return !!value.length

  if (value === undefined || value === null) {
    return false
  }

  if (value === false) {
    return true
  }

  if (typeof value === 'object') {
    if (Object.keys(value).length > 0) {
      return true
    }

    return false
  }

logger.debug(`<<< Exiting requiredFieldValidatorFn(value=${value})`);
  return !!String(value).length
}

export const isEmptyValidatorValue = (v: Validation) => {
logger.debug(`>>> Entering isEmptyValidatorValue(v=${v})`);
  if (v.type === StringValidationType.Regex) {
    return v.type && typeof v.regex === 'string' ? !v.regex.trim() : v.regex === null
  } else if (v.type && v.value !== undefined) {
    return v.type && typeof v.value === 'string' ? !v.value.trim() : v.value === null
  }

logger.debug(`<<< Exiting isEmptyValidatorValue(v=${v})`);
  return false
}

export const extractFieldValidator = (
  _validators: Validation[],
  element: ColumnType,
  maxTextLength = NC_MAX_TEXT_LENGTH_DEFAULT,
) => {
logger.debug(`>>> Entering extractFieldValidator(_validators=${_validators},element=${element},maxTextLength=${maxTextLength})`);
  const rules: RuleObject[] = []

  // Add column default validators
  if ([UITypes.Number, UITypes.Currency, UITypes.Percent].includes(element.uidt)) {
    rules.push(formNumberInputValidator(element))
  }

  // Add default max text length validator for text-based fields
  if (TEXT_INPUT_UITYPES.includes(element.uidt)) {
    rules.push(formMaxTextLengthValidator(maxTextLength))
  }

  switch (element.uidt) {
    case UITypes.Email: {
      if (parseProp(element.meta).validate) {
        rules.push(
          formEmailValidator({
            type: StringValidationType.Email,
          }),
        )
      }
      break
    }
    case UITypes.PhoneNumber: {
      if (parseProp(element.meta).validate) {
        rules.push(
          formPhoneNumberValidator({
            type: StringValidationType.PhoneNumber,
          }),
        )
      }
      break
    }
    case UITypes.URL: {
      if (parseProp(element.meta).validate) {
        rules.push(
          formUrlValidator({
            type: StringValidationType.Url,
          }),
        )
      }
      break
    }
  }

logger.debug(`<<< Exiting extractFieldValidator(_validators=${_validators},element=${element},maxTextLength=${maxTextLength})`);
  return rules
}

/**
 * @description:
 * This function sanitizes field names to ensure they are valid for form validation and avoid issues with nested object notation.
 * - Replaces dots ('.') with underscores ('_') because dot notation is used to access object properties in many form validation libraries (e.g., useForm),
 *   and having dots can cause the field to be treated as a nested object rather than a simple property.
 * - Replaces square brackets ('[]') with underscores ('_') to avoid the field being interpreted as an array or nested structure.
 *
 * This ensures the field names are flat, unique, and compatible with form validation libraries.
 * If the sanitized name already exists, a counter is appended to make it unique.
 */
export const getValidFieldName = (title: string, uniqueFieldNames: Set<string>) => {
logger.debug(`>>> Entering getValidFieldName(title=${title},uniqueFieldNames=${uniqueFieldNames})`);
  title = title.replace(/\./g, '_').replace(/\[|\]/g, '_')
  let counter = 1

  let newTitle = title
  while (uniqueFieldNames.has(newTitle)) {
    newTitle = `${title}_${counter}`
    counter++
  }
  uniqueFieldNames.add(newTitle)
logger.debug(`<<< Exiting getValidFieldName(title=${title},uniqueFieldNames=${uniqueFieldNames})`);
  return newTitle
}
