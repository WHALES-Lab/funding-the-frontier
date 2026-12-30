import { createStore, applyMiddleware } from 'redux';
import reducers from './reducers/index';
import thunk from 'redux-thunk';

export const store = createStore(
  reducers, // All the reducers
  {}, // Initial state
  applyMiddleware(thunk) // Enables async (thunk) action creators
);
