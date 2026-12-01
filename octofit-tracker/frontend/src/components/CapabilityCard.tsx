import { useEffect, useState } from 'react';

type Props = {
  title: string;
  description: string;
  loadData: () => Promise<unknown>;
  emptyMessage: string;
};

type CapabilityItem = Record<string, unknown>;

export function CapabilityCard({ title, description, loadData, emptyMessage }: Props) {
  const [items, setItems] = useState<CapabilityItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    setStatus('loading');

    loadData()
      .then((data) => {
        if (!Array.isArray(data) || !data.every((item) => typeof item === 'object' && item !== null && !Array.isArray(item))) {
          throw new Error('Invalid response data');
        }
        if (active) {
          setItems(data as CapabilityItem[]);
          setStatus('success');
        }
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [loadData]);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">{title}</h2>
        <p>{description}</p>
        {status === 'loading' && <p role="status">Loading {title.toLowerCase()}...</p>}
        {status === 'error' && <p role="alert">Unable to load {title.toLowerCase()}. Please try again.</p>}
        {status === 'success' && items.length === 0 && <p>{emptyMessage}</p>}
        {status === 'success' && items.length > 0 && (
          <ul>
            {items.map((item, index) => {
              const content = Object.entries(item)
                .filter(([key, value]) => !key.startsWith('_') && (
                  typeof value === 'string'
                  || typeof value === 'number'
                  || typeof value === 'boolean'
                  || (Array.isArray(value) && value.every((member) => typeof member === 'string'))
                ))
                .map(([, value]) => Array.isArray(value) ? value.join(', ') : String(value))
                .join(' · ');
              return <li key={String(item._id ?? index)}>{content}</li>;
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
