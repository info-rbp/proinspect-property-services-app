import './google-drive.css';
import { GoogleDriveWorkspace } from '../components/GoogleDriveWorkspace';

export const meta = () => [
  { title: 'Google Drive | ProInspect Property Services' },
  {
    name: 'description',
    content: 'Connect your Google Drive account to browse, upload, preview and manage ProInspect documents and brand images.',
  },
  { name: 'robots', content: 'noindex,nofollow' },
];

export default function GoogleDriveRoute() {
  return <GoogleDriveWorkspace />;
}
