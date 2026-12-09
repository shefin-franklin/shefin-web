if (process.env.NODE_ENV !== 'production' && process.env.HUSKY !== '0') {
  const { default: install } = await import('husky')
  const message = install()
  if (message) console.log(message)
}
