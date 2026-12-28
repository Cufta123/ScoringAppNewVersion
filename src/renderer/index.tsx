import { createRoot } from 'react-dom/client';
import App from './App';
import { startLanguage } from './utils/chooseLanguage';
import startFieldMessages from './utils/fieldMessages';

const container = document.getElementById('root') as HTMLElement;
const root = createRoot(container);
startFieldMessages(document);
startLanguage();
root.render(<App />);
