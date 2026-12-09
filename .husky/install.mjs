if (process.env.NODE_ENV !== 'production' && process.env.HUSKY !== '0') {
  // Filtered and production installs can omit root dev dependencies.
  let husky
  try {
    husky = import.meta.resolve('husky')
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error
  }
  if (husky) {
    const { default: install } = await import(husky)
    const message = install()
    if (message) console.log(message)
  }
}
