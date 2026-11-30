import React, { useState } from 'react';
import Home from './pages/Home';
import Lobby from './pages/Lobby';
import GameRoom from './pages/GameRoom';

export type AppPage = 'home' | 'create' | 'join' | 'game';

const App: React.FC = () => {
  const [page, setPage] = useState<AppPage>('home');

  return (
    <>
      {page === 'home' && (
        <Home
          onEnter={() => setPage('game')}
          onCreateGame={() => setPage('create')}
          onJoinGame={() => setPage('join')}
        />
      )}
      {(page === 'create' || page === 'join') && (
        <Lobby
          mode={page}
          onBack={() => setPage('home')}
          onLaunchDemo={() => setPage('game')}
        />
      )}
      {page === 'game' && <GameRoom onExit={() => setPage('home')} />}
    </>
  );
};

export default App;
