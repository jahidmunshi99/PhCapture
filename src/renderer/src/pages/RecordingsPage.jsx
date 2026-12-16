import { FolderOpen } from 'lucide-react'
import { Button, Card, EmptyState, PageHeader } from '../components/ui.jsx'

export function RecordingsPage({ saveFolder, onOpenSaveFolder }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Recordings" subtitle={saveFolder ? `Saved in ${saveFolder}` : undefined} />
      <Card bodyClassName="">
        <EmptyState
          icon={FolderOpen}
          title="No recordings yet"
          action={
            <Button onClick={onOpenSaveFolder}>
              <FolderOpen size={14} aria-hidden="true" /> Open save folder
            </Button>
          }
        >
          Finished recordings and screenshots will appear here with their duration, size and quick actions.
        </EmptyState>
      </Card>
    </div>
  )
}
