import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RoomStudioPoc } from '../features/room-studio/RoomStudioPoc';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root не найден');

createRoot(root).render(
  <StrictMode>
    <RoomStudioPoc />
  </StrictMode>,
);
