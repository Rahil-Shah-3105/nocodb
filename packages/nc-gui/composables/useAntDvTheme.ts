import { ConfigProvider } from 'ant-design-vue'
import tinycolor from 'tinycolor2'
const logger = NcDebug.initLogger()

export const useAntDvTheme = createGlobalState((config?: Partial<ThemeConfig>) => {
  const primaryColor = useCssVar('--color-primary', typeof document !== 'undefined' ? document.documentElement : null)
  const accentColor = useCssVar('--color-accent', typeof document !== 'undefined' ? document.documentElement : null)
  const defaultTheme = {
    primaryColor: themeV3Colors.brand[500],
    accentColor: themeV2Colors.pink['500'],
  }

  /** current theme config */
  const currentTheme = ref(defaultTheme)

  /** set initial config */
  setTheme(config ?? currentTheme.value)

  /** set theme */
  function setTheme(theme?: Partial<ThemeConfig>) {
	logger.debug(`>>> Entering setTheme(theme=${theme})`);
    const themePrimary = theme?.primaryColor ? tinycolor(theme.primaryColor) : tinycolor(themeV3Colors.brand[500])
    const themeAccent = theme?.accentColor ? tinycolor(theme.accentColor) : tinycolor(themeV2Colors.pink['500'])

	logger.debug(`setTheme(theme=${theme}): themePrimary → ${themePrimary}`);
	logger.debug(`setTheme(theme=${theme}): themeAccent → ${themeAccent}`);
    // convert hex colors to rgb values
    primaryColor.value = themePrimary.isValid() ? hexToRGB(themePrimary.toHex8String()) : hexToRGB(themeV3Colors.brand[500])
    accentColor.value = themeAccent.isValid() ? hexToRGB(themeAccent.toHex8String()) : hexToRGB(themeV2Colors.pink['500'])

	logger.debug(`<<< Exiting setTheme(theme=${theme})`);
    currentTheme.value = {
      primaryColor: themePrimary.toHex8String().toUpperCase().slice(0, -2),
      accentColor: themeAccent.toHex8String().toUpperCase().slice(0, -2),
    }

    ConfigProvider.config({
      theme: currentTheme.value,
    })
  }

  return {
    currentTheme,
    setTheme,
  }
})
