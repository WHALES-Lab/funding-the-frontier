/* eslint-disable no-restricted-globals */

export const ENVIRONMENT = process.env.NODE_ENV;
export const DEV_MODE = ENVIRONMENT === 'development';

export const ROOT_URL = process.env.REACT_APP_BASE_URL || (
  DEV_MODE ? 'http://127.0.0.1:5001/api' : location.origin + '/api'
);

const env = {
  ENVIRONMENT,
  ROOT_URL
};

export default env;
