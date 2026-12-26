import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';
import { Button } from '../ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog.tsx';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <Button
        onClick={install}
        variant={compact ? 'outline' : 'default'}
        size="sm"
        className="whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        Install App
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button onClick={() => setShowIOSGuide(true)} variant="outline" size="sm">
          <Download className="h-3.5 w-3.5" />
          Install App
        </Button>
        <Dialog open={showIOSGuide} onOpenChange={setShowIOSGuide}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Install OlympiadOS on iOS</DialogTitle>
              <DialogDescription>Add this web application to your home screen for standalone offline access.</DialogDescription>
            </DialogHeader>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground">
              <li>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
              <li>Scroll and choose <strong>Add to Home Screen</strong>.</li>
              <li>Confirm <strong>Add</strong> to launch OlympiadOS offline.</li>
            </ol>
            <div className="mt-5 flex justify-end">
              <Button variant="secondary" onClick={() => setShowIOSGuide(false)}>Close</Button>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return null;
};
