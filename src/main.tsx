import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

import { accountRequest } from './store/account';
import { useCampusStore } from './store/useCampusStore';

async function start() {
  try {
    const username = await accountRequest();
    if (username) {
      useCampusStore.getState().acceptAccount(username);
      useCampusStore.getState().setUIMode('explore');
    }
  } catch {
    // Guests can explore when the account service is offline.
  }
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode><App /></React.StrictMode>
  );
}

void start();
