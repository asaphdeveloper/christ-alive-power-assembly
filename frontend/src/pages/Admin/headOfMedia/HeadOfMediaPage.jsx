import { ResourceUploadPage } from '../shared/ResourceUploadPage';
import { useAuth } from '../../../auth/useAuth';

export function HeadOfMediaPage() {
  const { admin } = useAuth();
  const workspace = admin?.role === 'general-overseer'
    ? 'general-overseer'
    : 'head-of-media';
  return <ResourceUploadPage workspace={workspace} />;
}
