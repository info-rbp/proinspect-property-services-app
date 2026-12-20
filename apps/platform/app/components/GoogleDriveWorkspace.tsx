import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  initDriveAuth,
  signInWithGoogleDrive,
  signOutOfGoogleDrive,
  clearCachedDriveAccessToken,
} from '../lib/google-drive-auth';
import {
  DriveApiError,
  PROINSPECT_BRAND_IMAGES_FOLDER_ID,
  createDriveFolder,
  deleteDriveFilePermanently,
  downloadDriveFileBlob,
  extractDriveFolderId,
  formatBytes,
  formatDriveDate,
  friendlyMimeType,
  getDriveAbout,
  getDriveFileMetadata,
  isDriveFolder,
  listDriveFiles,
  renameDriveFile,
  setDriveFileTrashed,
  uploadDriveFile,
  type DriveAbout,
  type DriveFile,
  type DriveSection,
} from '../lib/google-drive-api';

interface Breadcrumb {
  id: string;
  name: string;
}

type ConfirmAction =
  | { kind: 'trash'; file: DriveFile }
  | { kind: 'restore'; file: DriveFile }
  | { kind: 'delete'; file: DriveFile }
  | { kind: 'rename'; file: DriveFile; newName: string };

const SECTION_LABELS: Record<DriveSection, string> = {
  'my-drive': 'My Drive',
  'brand-images': 'Brand Images',
  shared: 'Shared with me',
  starred: 'Starred',
  recent: 'Recent',
  all: 'All files',
  trash: 'Trash',
};

function GoogleIcon() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="gsi-material-button-icon"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}

function FileGlyph({ file, size = 34 }: { file: DriveFile; size?: number }) {
  if (isDriveFolder(file)) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
      </svg>
    );
  }
  if (file.mimeType.startsWith('image/')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9.5" r="1.5" />
        <path d="m21 15-5-5L5 20" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h6" />
    </svg>
  );
}

function GoogleSignInButton({
  onClick,
  disabled,
  label = 'Sign in with Google',
}: {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      className="gsi-material-button"
      onClick={onClick}
      disabled={disabled}
    >
      <div className="gsi-material-button-state" />
      <div className="gsi-material-button-content-wrapper">
        <div className="gsi-material-button-icon">
          <GoogleIcon />
        </div>
        <span className="gsi-material-button-contents">{label}</span>
        <span style={{ display: 'none' }}>{label}</span>
      </div>
    </button>
  );
}

export function GoogleDriveWorkspace() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [about, setAbout] = useState<DriveAbout | null>(null);
  const [section, setSection] = useState<DriveSection>('my-drive');
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [folderJumpInput, setFolderJumpInput] = useState('');
  const [orderBy, setOrderBy] = useState('folder,name');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [files, setFiles] = useState<DriveFile[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);

  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<DriveFile | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const [previewFile, setPreviewFile] = useState<DriveFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentFolderId = breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1].id : null;

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setNeedsReauth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setAbout(null);
        setFiles([]);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (confirmAction) setConfirmAction(null);
      else if (renameTarget) setRenameTarget(null);
      else if (showNewFolderModal) setShowNewFolderModal(false);
      else if (previewFile) setPreviewFile(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmAction, renameTarget, showNewFolderModal, previewFile]);

  const handleApiError = useCallback((error: unknown) => {
    if (error instanceof DriveApiError && error.status === 401) {
      clearCachedDriveAccessToken();
      setNeedsReauth(true);
      setErrorMessage('Your Google Drive session has expired. Sign in again to continue.');
      return;
    }
    setErrorMessage(
      error instanceof Error ? error.message : 'An unexpected Google Drive error occurred.',
    );
  }, []);

  const loadFiles = useCallback(
    async (
      activeToken: string,
      opts: { section: DriveSection; folderId: string | null; search: string; orderBy: string; pageToken?: string },
    ) => {
      const appending = Boolean(opts.pageToken);
      if (appending) setIsLoadingMore(true);
      else setIsLoadingFiles(true);
      setErrorMessage(null);
      try {
        const result = await listDriveFiles(activeToken, opts);
        setFiles((prev) => (appending ? [...prev, ...(result.files ?? [])] : result.files ?? []));
        setNextPageToken(result.nextPageToken);
      } catch (error) {
        handleApiError(error);
      } finally {
        setIsLoadingFiles(false);
        setIsLoadingMore(false);
      }
    },
    [handleApiError],
  );

  useEffect(() => {
    if (!token || needsAuth) return;
    getDriveAbout(token)
      .then((info) => setAbout(info))
      .catch(() => {
        // Quota metadata is optional; list call will handle 401 errors explicitly.
      });
  }, [token, needsAuth]);

  useEffect(() => {
    if (!token || needsAuth) return;
    loadFiles(token, {
      section,
      folderId: currentFolderId,
      search: searchQuery,
      orderBy,
    });
  }, [token, needsAuth, section, currentFolderId, searchQuery, orderBy, loadFiles]);

  useEffect(() => {
    if (!previewFile || !token || !previewFile.mimeType.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    setIsLoadingPreview(true);
    downloadDriveFileBlob(token, previewFile)
      .then(({ blob }) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl(previewFile.thumbnailLink ?? null);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPreview(false);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewFile, token]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    setErrorMessage(null);
    try {
      const result = await signInWithGoogleDrive();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        setNeedsReauth(false);
      }
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutOfGoogleDrive();
    setUser(null);
    setToken(null);
    setAbout(null);
    setFiles([]);
    setBreadcrumbs([]);
    setSearchInput('');
    setSearchQuery('');
    setNeedsAuth(true);
    setNeedsReauth(false);
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const switchSection = async (next: DriveSection) => {
    setStatusMessage(null);
    setErrorMessage(null);
    setSearchInput('');
    setSearchQuery('');
    setSection(next);
    if (next === 'brand-images') {
      setBreadcrumbs([{ id: PROINSPECT_BRAND_IMAGES_FOLDER_ID, name: 'ProInspect Brand Images' }]);
      setOrderBy('folder,name');
      return;
    }
    setBreadcrumbs([]);
    setOrderBy(next === 'recent' ? 'modifiedTime desc' : 'folder,name');
  };

  const openFolderById = async (rawInput: string) => {
    if (!token) return;
    const folderId = extractDriveFolderId(rawInput);
    if (!folderId) {
      setErrorMessage('Enter a valid Google Drive folder link or folder ID.');
      return;
    }
    setErrorMessage(null);
    try {
      const meta = await getDriveFileMetadata(token, folderId);
      setSection('all');
      setSearchInput('');
      setSearchQuery('');
      setBreadcrumbs([{ id: meta.id, name: meta.name }]);
      setFolderJumpInput('');
    } catch (error) {
      handleApiError(error);
    }
  };

  const refreshCurrentView = () => {
    if (!token) return;
    setStatusMessage(null);
    loadFiles(token, {
      section,
      folderId: currentFolderId,
      search: searchQuery,
      orderBy,
    });
  };

  const handleCreateFolder = async () => {
    if (!token) return;
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    setIsMutating(true);
    setErrorMessage(null);
    try {
      await createDriveFolder(token, trimmed, currentFolderId);
      setNewFolderName('');
      setShowNewFolderModal(false);
      setStatusMessage(`Created folder "${trimmed}".`);
      refreshCurrentView();
    } catch (error) {
      handleApiError(error);
    } finally {
      setIsMutating(false);
    }
  };

  const handleUploadFiles = async (selectedFiles: FileList | File[]) => {
    if (!token || !selectedFiles.length) return;
    const items = Array.from(selectedFiles);
    setIsUploading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      let uploaded = 0;
      for (const file of items) {
        await uploadDriveFile(token, file, currentFolderId);
        uploaded += 1;
      }
      setStatusMessage(`Uploaded ${uploaded} ${uploaded === 1 ? 'file' : 'files'} to Google Drive.`);
      refreshCurrentView();
    } catch (error) {
      handleApiError(error);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (section === 'trash') return;
    if (event.dataTransfer.files?.length) {
      void handleUploadFiles(event.dataTransfer.files);
    }
  };

  const handleDownload = async (file: DriveFile) => {
    if (!token) return;
    setErrorMessage(null);
    try {
      const { blob, filename } = await downloadDriveFileBlob(token, file);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      handleApiError(error);
    }
  };

  const executeConfirmedAction = async () => {
    if (!token || !confirmAction) return;
    setIsMutating(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      if (confirmAction.kind === 'rename') {
        await renameDriveFile(token, confirmAction.file.id, confirmAction.newName);
        setStatusMessage(`Renamed "${confirmAction.file.name}" to "${confirmAction.newName}".`);
      } else if (confirmAction.kind === 'trash') {
        await setDriveFileTrashed(token, confirmAction.file.id, true);
        setStatusMessage(`Moved "${confirmAction.file.name}" to Trash.`);
      } else if (confirmAction.kind === 'restore') {
        await setDriveFileTrashed(token, confirmAction.file.id, false);
        setStatusMessage(`Restored "${confirmAction.file.name}" from Trash.`);
      } else if (confirmAction.kind === 'delete') {
        await deleteDriveFilePermanently(token, confirmAction.file.id);
        setStatusMessage(`Permanently deleted "${confirmAction.file.name}".`);
      }
      setConfirmAction(null);
      setRenameTarget(null);
      if (previewFile && confirmAction.file.id === previewFile.id && confirmAction.kind !== 'rename') {
        setPreviewFile(null);
      }
      refreshCurrentView();
    } catch (error) {
      handleApiError(error);
    } finally {
      setIsMutating(false);
    }
  };

  const quotaUsed = Number(about?.storageQuota?.usage ?? 0);
  const quotaLimit = Number(about?.storageQuota?.limit ?? 0);
  const quotaPercent = quotaLimit > 0 ? Math.min(100, Math.round((quotaUsed / quotaLimit) * 100)) : 0;

  if (isCheckingAuth) {
    return (
      <section className="pi-drive-page">
        <div className="site-container">
          <div className="pi-drive-connect-card" role="status" aria-live="polite">
            <p className="eyebrow">Google Drive</p>
            <h1>Checking your connection…</h1>
            <p className="lead">Preparing your Google Drive workspace.</p>
          </div>
        </div>
      </section>
    );
  }

  if (needsAuth) {
    return (
      <section className="pi-drive-page">
        <div className="site-container">
          <div className="pi-drive-connect-card">
            <p className="eyebrow">ProInspect · Google Drive</p>
            <h1>Connect your Google Drive</h1>
            <p className="lead">
              Sign in with your Google account to browse folders, preview brand and property assets,
              upload files, and manage documents directly inside ProInspect.
            </p>
            <div className="pi-drive-capability-grid">
              <div className="pi-drive-capability">
                <strong>Browse &amp; search</strong>
                <span>Open My Drive, shared folders, starred files, or jump straight to the Brand Images folder.</span>
              </div>
              <div className="pi-drive-capability">
                <strong>Upload &amp; organise</strong>
                <span>Create folders and drag-and-drop files straight into any authorised Drive folder.</span>
              </div>
              <div className="pi-drive-capability">
                <strong>Protected changes</strong>
                <span>Every rename, Trash move, restore, or permanent deletion requires your explicit confirmation.</span>
              </div>
            </div>
            {authNotice && (
              <div className="pi-drive-alert error" role="alert">
                <span>{authNotice}</span>
              </div>
            )}
            <div className="pi-drive-connect-actions">
              <GoogleSignInButton onClick={handleSignIn} disabled={isSigningIn} />
            </div>
            <p className="pi-drive-privacy-note">
              Access is only granted with your permission. Your Google access token stays in memory
              for this session only and is cleared when you sign out.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="pi-drive-page">
      <div className="site-container">
        <div className="pi-drive-header">
          <div>
            <p className="eyebrow">ProInspect · Google Drive</p>
            <h1>Google Drive files</h1>
          </div>
          <div className="pi-drive-account">
            <div className="pi-drive-account-meta">
              <strong>{about?.user?.displayName || user?.displayName || 'Connected account'}</strong>
              <span>{about?.user?.emailAddress || user?.email || ''}</span>
            </div>
            <button type="button" className="button secondary" onClick={refreshCurrentView}>
              Refresh
            </button>
            <button type="button" className="button secondary" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </div>

        <div className="pi-drive-shell">
          <aside className="pi-drive-sidebar" aria-label="Google Drive navigation">
            <div className="pi-drive-primary-actions">
              <button
                type="button"
                className="button"
                disabled={section === 'trash' || isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? 'Uploading…' : 'Upload files'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files?.length) void handleUploadFiles(e.target.files);
                }}
              />
              <button
                type="button"
                className="button secondary"
                disabled={section === 'trash'}
                onClick={() => {
                  setNewFolderName('');
                  setShowNewFolderModal(true);
                }}
              >
                New folder
              </button>
            </div>

            <nav className="pi-drive-nav" aria-label="Drive folders">
              {(Object.keys(SECTION_LABELS) as DriveSection[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-current={section === key ? 'page' : undefined}
                  onClick={() => void switchSection(key)}
                >
                  {SECTION_LABELS[key]}
                </button>
              ))}
            </nav>

            {about?.storageQuota && (
              <div className="pi-drive-quota">
                <strong>Storage</strong>
                <div className="pi-drive-quota-bar" aria-hidden="true">
                  <span style={{ width: `${quotaPercent}%` }} />
                </div>
                <span>
                  {formatBytes(about.storageQuota.usage)}
                  {quotaLimit > 0 ? ` of ${formatBytes(about.storageQuota.limit)} used` : ' used'}
                </span>
              </div>
            )}
          </aside>

          <div
            className={`pi-drive-main pi-drive-dropzone${isDragging ? ' is-dragging' : ''}`}
            onDragOver={(e) => {
              if (section === 'trash') return;
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget === e.target) setIsDragging(false);
            }}
            onDrop={handleDrop}
          >
            <form
              className="pi-drive-toolbar"
              onSubmit={(e) => {
                e.preventDefault();
                setSearchQuery(searchInput.trim());
              }}
            >
              <div className="pi-drive-search">
                <input
                  type="search"
                  aria-label="Search files in Google Drive"
                  placeholder="Search files by name…"
                  value={searchInput}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSearchInput(next);
                    if (next === '') setSearchQuery('');
                  }}
                />
              </div>
              <button type="submit" className="button secondary">
                Search
              </button>
              <select
                aria-label="Sort files"
                value={orderBy}
                onChange={(e) => setOrderBy(e.target.value)}
                style={{ width: 'auto' }}
              >
                <option value="folder,name">Name (A–Z)</option>
                <option value="folder,name desc">Name (Z–A)</option>
                <option value="modifiedTime desc">Last modified</option>
                <option value="quotaBytesUsed desc">Largest first</option>
              </select>
              <div className="pi-drive-view-toggle" role="group" aria-label="Layout view">
                <button
                  type="button"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                >
                  Grid
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                >
                  List
                </button>
              </div>
            </form>

            <form
              className="pi-drive-folder-jump"
              onSubmit={(e) => {
                e.preventDefault();
                void openFolderById(folderJumpInput);
              }}
            >
              <input
                type="text"
                aria-label="Open Google Drive folder URL or ID"
                placeholder="Paste a Google Drive folder URL or folder ID…"
                value={folderJumpInput}
                onChange={(e) => setFolderJumpInput(e.target.value)}
              />
              <button type="submit" className="button secondary">
                Open folder
              </button>
              <button
                type="button"
                className="button secondary"
                onClick={() => void switchSection('brand-images')}
              >
                Brand Images
              </button>
            </form>

            <nav className="pi-drive-breadcrumbs" aria-label="Current folder path">
              <button
                type="button"
                onClick={() => {
                  if (section === 'brand-images') {
                    setBreadcrumbs([{ id: PROINSPECT_BRAND_IMAGES_FOLDER_ID, name: 'ProInspect Brand Images' }]);
                  } else {
                    setBreadcrumbs([]);
                  }
                }}
              >
                {SECTION_LABELS[section]}
              </button>
              {breadcrumbs.map((crumb, idx) => (
                <span key={crumb.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span aria-hidden="true">/</span>
                  {idx === breadcrumbs.length - 1 ? (
                    <span className="current">{crumb.name}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setBreadcrumbs((prev) => prev.slice(0, idx + 1))}
                    >
                      {crumb.name}
                    </button>
                  )}
                </span>
              ))}
            </nav>

            {errorMessage && (
              <div className="pi-drive-alert error" role="alert">
                <span>{errorMessage}</span>
                {needsReauth ? (
                  <GoogleSignInButton onClick={handleSignIn} disabled={isSigningIn} label="Reconnect Google Drive" />
                ) : (
                  <button type="button" className="button secondary" onClick={refreshCurrentView}>
                    Try again
                  </button>
                )}
              </div>
            )}

            {statusMessage && (
              <div className="pi-drive-alert success" role="status">
                <span>{statusMessage}</span>
                <button
                  type="button"
                  className="pi-drive-icon-btn"
                  onClick={() => setStatusMessage(null)}
                >
                  Dismiss
                </button>
              </div>
            )}

            {isLoadingFiles ? (
              <div className="pi-drive-skeleton-grid" aria-busy="true" aria-label="Loading files">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="pi-drive-skeleton" />
                ))}
              </div>
            ) : files.length === 0 ? (
              <div className="pi-drive-empty">
                <h2>No items found</h2>
                <p>
                  {searchQuery
                    ? `No files matched "${searchQuery}" in this location.`
                    : section === 'trash'
                      ? 'Your Google Drive Trash is empty.'
                      : 'This folder has no files yet. Upload files or create a new folder to get started.'}
                </p>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="pi-drive-grid">
                {files.map((file) => {
                  const folder = isDriveFolder(file);
                  return (
                    <article key={file.id} className="pi-drive-card">
                      <button
                        type="button"
                        className="pi-drive-card-preview"
                        aria-label={folder ? `Open folder ${file.name}` : `Preview ${file.name}`}
                        onClick={() => {
                          if (folder) {
                            setBreadcrumbs((prev) => [...prev, { id: file.id, name: file.name }]);
                          } else {
                            setPreviewFile(file);
                          }
                        }}
                      >
                        {file.thumbnailLink && !folder ? (
                          <img
                            src={file.thumbnailLink}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <FileGlyph file={file} size={38} />
                        )}
                      </button>
                      <div className="pi-drive-card-body">
                        <button
                          type="button"
                          className="pi-drive-card-title"
                          title={file.name}
                          onClick={() => {
                            if (folder) {
                              setBreadcrumbs((prev) => [...prev, { id: file.id, name: file.name }]);
                            } else {
                              setPreviewFile(file);
                            }
                          }}
                        >
                          {file.name}
                        </button>
                        <div className="pi-drive-card-meta">
                          {friendlyMimeType(file.mimeType)} · {folder ? 'Folder' : formatBytes(file.size)}
                        </div>
                        <div className="pi-drive-card-meta">{formatDriveDate(file.modifiedTime)}</div>
                        <div className="pi-drive-card-actions">
                          {file.webViewLink && (
                            <a
                              className="pi-drive-icon-btn"
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Open
                            </a>
                          )}
                          {!folder && (
                            <button
                              type="button"
                              className="pi-drive-icon-btn"
                              onClick={() => void handleDownload(file)}
                            >
                              Download
                            </button>
                          )}
                          {section === 'trash' ? (
                            <>
                              <button
                                type="button"
                                className="pi-drive-icon-btn"
                                onClick={() => setConfirmAction({ kind: 'restore', file })}
                              >
                                Restore
                              </button>
                              <button
                                type="button"
                                className="pi-drive-icon-btn danger"
                                onClick={() => setConfirmAction({ kind: 'delete', file })}
                              >
                                Delete
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="pi-drive-icon-btn"
                                onClick={() => {
                                  setRenameTarget(file);
                                  setRenameDraft(file.name);
                                }}
                              >
                                Rename
                              </button>
                              <button
                                type="button"
                                className="pi-drive-icon-btn danger"
                                onClick={() => setConfirmAction({ kind: 'trash', file })}
                              >
                                Trash
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="pi-drive-table-wrap">
                <table className="pi-drive-table">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Type</th>
                      <th scope="col">Size</th>
                      <th scope="col">Modified</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {files.map((file) => {
                      const folder = isDriveFolder(file);
                      return (
                        <tr key={file.id}>
                          <td>
                            <button
                              type="button"
                              className="pi-drive-file-link"
                              onClick={() => {
                                if (folder) {
                                  setBreadcrumbs((prev) => [...prev, { id: file.id, name: file.name }]);
                                } else {
                                  setPreviewFile(file);
                                }
                              }}
                            >
                              <FileGlyph file={file} size={20} />
                              <span>{file.name}</span>
                            </button>
                          </td>
                          <td>{friendlyMimeType(file.mimeType)}</td>
                          <td>{folder ? '—' : formatBytes(file.size)}</td>
                          <td>{formatDriveDate(file.modifiedTime)}</td>
                          <td>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                              {!folder && (
                                <button
                                  type="button"
                                  className="pi-drive-icon-btn"
                                  onClick={() => void handleDownload(file)}
                                >
                                  Download
                                </button>
                              )}
                              {section === 'trash' ? (
                                <>
                                  <button
                                    type="button"
                                    className="pi-drive-icon-btn"
                                    onClick={() => setConfirmAction({ kind: 'restore', file })}
                                  >
                                    Restore
                                  </button>
                                  <button
                                    type="button"
                                    className="pi-drive-icon-btn danger"
                                    onClick={() => setConfirmAction({ kind: 'delete', file })}
                                  >
                                    Delete
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="pi-drive-icon-btn"
                                    onClick={() => {
                                      setRenameTarget(file);
                                      setRenameDraft(file.name);
                                    }}
                                  >
                                    Rename
                                  </button>
                                  <button
                                    type="button"
                                    className="pi-drive-icon-btn danger"
                                    onClick={() => setConfirmAction({ kind: 'trash', file })}
                                  >
                                    Trash
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {nextPageToken && !isLoadingFiles && (
              <div style={{ marginTop: '1.25rem', textAlign: 'center' }}>
                <button
                  type="button"
                  className="button secondary"
                  disabled={isLoadingMore}
                  onClick={() => {
                    if (!token) return;
                    void loadFiles(token, {
                      section,
                      folderId: currentFolderId,
                      search: searchQuery,
                      orderBy,
                      pageToken: nextPageToken,
                    });
                  }}
                >
                  {isLoadingMore ? 'Loading more…' : 'Load more files'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* New Folder Modal */}
      {showNewFolderModal && (
        <div className="pi-drive-modal-backdrop" role="presentation">
          <div className="pi-drive-modal" role="dialog" aria-modal="true" aria-labelledby="new-folder-title">
            <h2 id="new-folder-title">Create new folder</h2>
            <p>
              Create a folder inside{' '}
              <strong>
                {breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1].name : SECTION_LABELS[section]}
              </strong>
              .
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCreateFolder();
              }}
            >
              <input
                type="text"
                autoFocus
                required
                aria-label="Folder name"
                placeholder="Folder name"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
              />
              <div className="pi-drive-modal-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setShowNewFolderModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="button" disabled={isMutating || !newFolderName.trim()}>
                  {isMutating ? 'Creating…' : 'Create folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Input Modal (steps into confirmation dialog before mutating) */}
      {renameTarget && !confirmAction && (
        <div className="pi-drive-modal-backdrop" role="presentation">
          <div className="pi-drive-modal" role="dialog" aria-modal="true" aria-labelledby="rename-title">
            <h2 id="rename-title">Rename item</h2>
            <p>
              Enter a new name for <strong>{renameTarget.name}</strong>. You will be asked to
              confirm before saving.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = renameDraft.trim();
                if (!trimmed || trimmed === renameTarget.name) return;
                setConfirmAction({ kind: 'rename', file: renameTarget, newName: trimmed });
              }}
            >
              <input
                type="text"
                autoFocus
                required
                aria-label="New name"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
              />
              <div className="pi-drive-modal-actions">
                <button type="button" className="button secondary" onClick={() => setRenameTarget(null)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button"
                  disabled={!renameDraft.trim() || renameDraft.trim() === renameTarget.name}
                >
                  Review change
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal for ALL mutating / destructive Drive operations */}
      {confirmAction && (
        <div className="pi-drive-modal-backdrop" role="presentation">
          <div className="pi-drive-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h2 id="confirm-title">
              {confirmAction.kind === 'delete'
                ? 'Permanently delete item?'
                : confirmAction.kind === 'trash'
                  ? 'Move item to Trash?'
                  : confirmAction.kind === 'restore'
                    ? 'Restore item from Trash?'
                    : 'Confirm rename?'}
            </h2>
            <p>
              {confirmAction.kind === 'delete' && (
                <>
                  Are you sure you want to permanently delete{' '}
                  <strong>{confirmAction.file.name}</strong> from Google Drive? This action cannot be
                  undone.
                </>
              )}
              {confirmAction.kind === 'trash' && (
                <>
                  Move <strong>{confirmAction.file.name}</strong> to Google Drive Trash? You can
                  restore it later from the Trash view.
                </>
              )}
              {confirmAction.kind === 'restore' && (
                <>
                  Restore <strong>{confirmAction.file.name}</strong> from Trash back to Google Drive?
                </>
              )}
              {confirmAction.kind === 'rename' && (
                <>
                  Rename <strong>{confirmAction.file.name}</strong> to{' '}
                  <strong>{confirmAction.newName}</strong> in Google Drive?
                </>
              )}
            </p>
            <div className="pi-drive-modal-actions">
              <button
                type="button"
                className="button secondary"
                disabled={isMutating}
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button"
                disabled={isMutating}
                onClick={() => void executeConfirmedAction()}
              >
                {isMutating
                  ? 'Updating…'
                  : confirmAction.kind === 'delete'
                    ? 'Delete permanently'
                    : confirmAction.kind === 'trash'
                      ? 'Move to Trash'
                      : confirmAction.kind === 'restore'
                        ? 'Restore'
                        : 'Confirm rename'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File Preview & Metadata Modal */}
      {previewFile && (
        <div className="pi-drive-modal-backdrop" role="presentation">
          <div className="pi-drive-modal wide" role="dialog" aria-modal="true" aria-labelledby="preview-title">
            <h2 id="preview-title">{previewFile.name}</h2>
            <div className="pi-drive-preview-media">
              {previewFile.mimeType.startsWith('image/') ? (
                isLoadingPreview ? (
                  <span>Loading preview…</span>
                ) : previewUrl ? (
                  <img src={previewUrl} alt={previewFile.name} />
                ) : (
                  <FileGlyph file={previewFile} size={64} />
                )
              ) : (
                <FileGlyph file={previewFile} size={64} />
              )}
            </div>
            <dl className="pi-drive-meta-list">
              <dt>Type</dt>
              <dd>{friendlyMimeType(previewFile.mimeType)}</dd>
              <dt>Size</dt>
              <dd>{formatBytes(previewFile.size)}</dd>
              <dt>Last modified</dt>
              <dd>{formatDriveDate(previewFile.modifiedTime)}</dd>
              <dt>Created</dt>
              <dd>{formatDriveDate(previewFile.createdTime)}</dd>
              <dt>File ID</dt>
              <dd>{previewFile.id}</dd>
            </dl>
            <div className="pi-drive-modal-actions">
              {previewFile.webViewLink && (
                <a
                  className="button secondary"
                  href={previewFile.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open in Google Drive
                </a>
              )}
              <button
                type="button"
                className="button secondary"
                onClick={() => void handleDownload(previewFile)}
              >
                Download
              </button>
              <button type="button" className="button" onClick={() => setPreviewFile(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
