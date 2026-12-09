import { FileText, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { dateTime } from '../../lib/format.js';
import { Empty, ErrorNote, Loading, PageHeader, Panel, useToast } from '../../components/ui.jsx';
import { UploadButton } from './Progress.jsx';

export default function Files() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi('/uploads?kind=document');
  const del = async (id) => {
    if (!window.confirm('Delete this file?')) return;
    try {
      await api.delete(`/uploads/${id}`);
      toast('File deleted');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };
  return (
    <div>
      <PageHeader title="Files" description="Share documents with your coach, such as a blood test or a doctor’s note. PDF, JPG, PNG or WEBP up to 10 MB." actions={<UploadButton kind="document" accept="application/pdf,image/jpeg,image/png,image/webp" label="Upload file" onDone={reload} />} />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <Empty title="No files yet">Files you upload here are visible to you and your coach only.</Empty>
      ) : (
        <Panel bodyClass="p-0">
          <ul className="divide-y divide-chalk-2">
            {data.items.map((f) => (
              <li key={f._id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <FileText className="h-5 w-5 shrink-0 text-steel" aria-hidden="true" />
                <a href={f.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-medium underline-offset-4 hover:underline">
                  {f.originalName || 'Document'}
                </a>
                <span className="hidden text-[13px] text-steel sm:inline">{dateTime(f.createdAt)}</span>
                <button type="button" className="rounded-md p-2 text-steel hover:bg-chalk hover:text-plate-red" onClick={() => del(f._id)} aria-label={`Delete ${f.originalName || 'file'}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
