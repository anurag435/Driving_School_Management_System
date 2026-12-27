import { useEffect, useRef, useState } from 'react';

export default function SignaturePad({ initialValue, onSave, label = 'Digital Signature' }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [editing, setEditing] = useState(!initialValue);

  
  useEffect(() => {
    if (!editing || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#362011';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [editing]);

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvasRef.current.width,
      y: ((clientY - rect.top) / rect.height) * canvasRef.current.height,
    };
  };

  const start = (e) => {
    e.preventDefault();
    drawingRef.current = true;
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const move = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasStroke(true);
  };

  const end = () => {
    drawingRef.current = false;
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const save = async () => {
    if (!hasStroke) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    await onSave(dataUrl);
    setEditing(false);
    setHasStroke(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-600">{label}</p>
        {initialValue && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="cursor-pointer text-xs font-semibold text-amber-600 hover:underline"
          >
            Re-sign
          </button>
        )}
      </div>

      {!editing && initialValue ? (
        <div className="rounded-xl border border-navy-200 bg-white p-2">
          <img src={initialValue} alt="Saved signature" className="h-20 w-full object-contain" />
        </div>
      ) : (
        <div className="space-y-2">
          <canvas
            ref={canvasRef}
            width={420}
            height={130}
            onMouseDown={start}
            onMouseMove={move}
            onMouseUp={end}
            onMouseLeave={end}
            onTouchStart={start}
            onTouchMove={move}
            onTouchEnd={end}
            className="w-full cursor-crosshair touch-none rounded-xl border-2 border-dashed border-navy-200 bg-white"
          />
          <div className="flex gap-2">
            <button type="button" onClick={clear} className="btn-outline !px-3 !py-1.5 text-xs">
              Clear
            </button>
            <button
              type="button"
              disabled={!hasStroke}
              onClick={save}
              className="btn !px-3 !py-1.5 text-xs"
            >
              Save signature
            </button>
            {initialValue && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="cursor-pointer px-2 text-xs text-slate-500 hover:text-navy-800"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
