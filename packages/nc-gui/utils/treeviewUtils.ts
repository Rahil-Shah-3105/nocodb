// based on source restriction decide the icon color
import type { SourceType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()
import { clientTypes } from '~/utils/baseCreateUtils'

export const getSourceIconColor = (source: SourceType) => {
logger.debug(`>>> Entering getSourceIconColor(source=${source})`);
  if (source.is_schema_readonly && source.is_data_readonly) {
    return '#278bff'
  }
  if (source.is_schema_readonly) {
    return '#df830f'
  }
logger.debug(`<<< Exiting getSourceIconColor(source=${source})`);
  return '#de0062'
}

// based on source restriction decide the tooltip message with docs link
export const getSourceTooltip = (source: SourceType) => {
logger.debug(`>>> Entering getSourceTooltip(source=${source})`);
  const dbLabel = `Connection type is ${clientTypes.find((c) => c.value === source.type)?.text || source.type?.toUpperCase()}.`

logger.debug(`getSourceTooltip(source=${source}): dbLabel → ${dbLabel}`);
  if (source.is_schema_readonly && source.is_data_readonly) {
    return h(
      'div',
      {
        className: 'w-max',
      },
      [
        dbLabel,
        h('br'),
        'Both data and schema editing are disabled.',
        h('br'),
        'This configuration is ideal for read-only use cases of the database.',
        h('br'),
        h(
          'a',
          {
            className: '!text-current',
            href: 'https://nocodb.com/docs/product-docs/data-sources/connect-to-data-source#configuring-permissions',
            target: '_blank',
          },
          'Learn more',
        ),
      ],
    )
  }
  if (source.is_schema_readonly) {
    return h(
      'div',
      {
        className: 'max-w-90',
      },
      [
        dbLabel,
        h('br'),
        'Data editing is allowed, while schema editing is forbidden.',
        h('br'),
        'This configuration is ideal to enable trusted users to directly change the database content.',
        h('br'),
        h(
          'a',
          {
            className: '!text-current',
            href: 'https://nocodb.com/docs/product-docs/data-sources/connect-to-data-source#configuring-permissions',
            target: '_blank',
          },
          'Learn more',
        ),
      ],
    )
  }
  return h(
    'div',
    {
      className: 'max-w-90',
    },
    [
      dbLabel,
      h('br'),
      'Both data and schema editing are enabled.',
      h('br'),
      'We highly recommend ',
      h(
        'a',
        {
          className: '!text-current',
          href: 'https://nocodb.com/docs/product-docs/data-sources/connect-to-data-source#configuring-permissions',
          target: '_blank',
        },
        'disabling schema editing',
      ),
      ' to maintain data integrity and avoid potential issues.',
    ],
  )
logger.debug(`<<< Exiting getSourceTooltip(source=${source})`);
}
