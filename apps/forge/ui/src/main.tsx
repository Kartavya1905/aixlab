import { view } from '@forge/bridge';
import { createRoot } from 'react-dom/client';
import { Panel } from './Panel';
import './styles.css';

void view.theme.enable(); // follow the user's Jira light or dark theme
createRoot(document.getElementById('root')!).render(<Panel />);
