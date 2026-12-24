'use strict';
exports.handler = async (event) => require('./_premium/runtime')(event)['revoke'](event);
