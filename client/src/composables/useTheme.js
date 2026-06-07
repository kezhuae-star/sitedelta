/**
 * Singleton-composable управления темой и размером шрифта.
 * Модульный уровень — ref и применение класса происходят один раз при импорте.
 */
import { ref } from 'vue'

// ── Тема ───────────────────────────────────────────────────────────────────
const THEME_KEY = 'delta-theme'
const FONT_KEY  = 'delta-font'

function systemPrefersDark() {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

const storedTheme = localStorage.getItem(THEME_KEY)
const isDark = ref(storedTheme !== null ? storedTheme === 'dark' : systemPrefersDark())

function applyTheme(dark) {
    document.documentElement.classList.toggle('dark', dark)
}

// ── Шрифт ──────────────────────────────────────────────────────────────────
// Допустимые значения: 'small' | 'normal' | 'large'
const FONT_SIZES = ['small', 'normal', 'large']
const storedFont = localStorage.getItem(FONT_KEY)
const fontSize = ref(FONT_SIZES.includes(storedFont) ? storedFont : 'normal')

function applyFont(size) {
    document.documentElement.setAttribute('data-font', size)
}

// Применяем сразу при импорте (до рендера Vue) — без мигания
applyTheme(isDark.value)
applyFont(fontSize.value)

export function useTheme() {
    function toggle() {
        isDark.value = !isDark.value
        applyTheme(isDark.value)
        localStorage.setItem(THEME_KEY, isDark.value ? 'dark' : 'light')
    }

    function setFontSize(size) {
        if (!FONT_SIZES.includes(size)) return
        fontSize.value = size
        applyFont(size)
        localStorage.setItem(FONT_KEY, size)
    }

    return { isDark, toggle, fontSize, setFontSize, FONT_SIZES }
}
