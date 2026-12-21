// Jest's DOM environment with a current jsdom. `jest-environment-jsdom` pins
// jsdom 26, whose parse5 7 has a known vulnerability; Jest 30 publishes the
// same environment without jsdom so that projects can bring their own.
const {
  default: JSDOMEnvironment,
} = require('@jest/environment-jsdom-abstract')
const jsdom = require('jsdom')

module.exports = class extends JSDOMEnvironment {
  constructor(config, context) {
    super(config, context, jsdom)
  }
}
