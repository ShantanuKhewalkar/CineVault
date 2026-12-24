import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderPlus, Plus, Trash2, X } from 'lucide-react';
import { useCineVault } from '../context/AuthContext';
import type { MediaItem } from '../shared/types';
import { PosterArt } from '../components/PosterArt';

interface CollectionsPageProps {
  catalog: MediaItem[];
}

export function CollectionsPage({ catalog }: CollectionsPageProps) {
  const { collections, createCollection, updateCollection, deleteCollection, notify } = useCineVault();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [activeAddId, setActiveAddId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      notify('Collection name must be at least 2 characters.', 'error');
      return;
    }
    setCreating(true);
    try {
      await createCollection(name.trim(), description.trim());
      setName('');
      setDescription('');
    } catch (err) {
      notify((err as Error).message || 'Could not create collection.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleRemoveItem = async (collectionId: string, mediaType: string, tmdbId: number) => {
    const col = collections.find((c) => c.id === collectionId);
    if (!col) return;
    await updateCollection(collectionId, {
      items: col.items.filter((i) => !(i.mediaType === mediaType && i.tmdbId === tmdbId)),
    });
    notify('Removed title from collection.');
  };

  const handleAddItem = async (collectionId: string, item: MediaItem) => {
    const col = collections.find((c) => c.id === collectionId);
    if (!col) return;
    if (col.items.some((i) => i.mediaType === item.mediaType && i.tmdbId === item.tmdbId)) {
      notify(`"${item.title}" is already in this collection.`);
      return;
    }
    await updateCollection(collectionId, {
      items: [
        ...col.items,
        {
          tmdbId: item.tmdbId,
          mediaType: item.mediaType,
          title: item.title,
          year: item.year,
          posterUrl: item.posterUrl,
          posterPalette: item.posterPalette,
          voteAverage: item.voteAverage,
        },
      ],
    });
    notify(`Added "${item.title}" to "${col.name}".`, 'success');
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">My Collections</h1>
        <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
          Curate themed shelves like Weekend Watchlist, Best Thrillers, or Must Watch Before 2027.
        </p>
      </div>

      {/* Create New Collection Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <label className="md:col-span-4 space-y-1 text-xs font-medium text-[#5C5868] dark:text-[#9D96AD]">
          <span>Collection name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Best Thriller Movies"
            className="w-full h-10 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 text-sm text-[#14131A] dark:text-[#F4F2F8]"
          />
        </label>
        <label className="md:col-span-6 space-y-1 text-xs font-medium text-[#5C5868] dark:text-[#9D96AD]">
          <span>Description</span>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short note about this shelf"
            className="w-full h-10 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 text-sm text-[#14131A] dark:text-[#F4F2F8]"
          />
        </label>
        <button
          type="submit"
          disabled={creating}
          className="md:col-span-2 h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] disabled:opacity-60 text-white text-sm font-medium px-4 transition-colors whitespace-nowrap"
        >
          <FolderPlus className="w-4 h-4" />
          Create
        </button>
      </form>

      {collections.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-12 text-center space-y-2">
          <h2 className="font-display text-lg font-semibold">No collections yet</h2>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
            Create your first custom collection using the form above.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {collections.map((col) => (
            <section
              key={col.id}
              className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold">{col.name}</h2>
                  {col.description && (
                    <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] mt-0.5">{col.description}</p>
                  )}
                  <p className="text-xs text-[#757082] dark:text-[#8E879E] tabular-nums mt-1">
                    {col.items.length} {col.items.length === 1 ? 'title' : 'titles'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveAddId((prev) => (prev === col.id ? null : col.id))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 dark:border-white/10 px-3 py-1.5 text-xs font-medium hover:border-[#7C5CFC]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add title
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteCollection(col.id)}
                    aria-label={`Delete collection ${col.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C5868] dark:text-[#9D96AD] hover:text-[#E11D48] hover:bg-[#E11D48]/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {activeAddId === col.id && (
                <div className="rounded-xl bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 p-3 flex flex-wrap gap-2">
                  {catalog.slice(0, 10).map((item) => (
                    <button
                      key={`${item.mediaType}:${item.tmdbId}`}
                      type="button"
                      onClick={() => void handleAddItem(col.id, item)}
                      className="rounded-lg bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 px-2.5 py-1 text-xs hover:border-[#7C5CFC] transition-colors"
                    >
                      + {item.title}
                    </button>
                  ))}
                </div>
              )}

              {col.items.length === 0 ? (
                <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] py-4">
                  Click “Add title” above or use the Collect button on any movie or series detail page.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                  {col.items.map((it) => (
                    <div key={`${it.mediaType}:${it.tmdbId}`} className="group relative space-y-1.5">
                      <Link
                        to={`/${it.mediaType}/${it.tmdbId}`}
                        className="block aspect-[2/3] rounded-lg overflow-hidden border border-black/10 dark:border-white/10"
                      >
                        <PosterArt
                          title={it.title}
                          year={it.year}
                          mediaType={it.mediaType}
                          posterUrl={it.posterUrl}
                          palette={it.posterPalette}
                        />
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleRemoveItem(col.id, it.mediaType, it.tmdbId)}
                        aria-label={`Remove ${it.title} from ${col.name}`}
                        className="absolute top-1.5 right-1.5 h-6 w-6 rounded-md bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <Link
                        to={`/${it.mediaType}/${it.tmdbId}`}
                        className="block text-xs font-semibold truncate hover:text-[#7C5CFC]"
                      >
                        {it.title}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
