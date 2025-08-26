import { Button } from "@/components/ui/button";
import { Position } from "@/lib/types";

interface PositionSelectorProps {
  selectedPosition: Position;
  onPositionChange: (position: Position) => void;
}

export default function PositionSelector({ 
  selectedPosition, 
  onPositionChange 
}: PositionSelectorProps) {
  const positions: Position[] = [
    'top-left', 'top-center', 'top-right',
    'center-left', 'center', 'center-right',
    'bottom-left', 'bottom-center', 'bottom-right'
  ];

  const positionNames: Record<Position, string> = {
    'top-left': 'Top Left',
    'top-center': 'Top Center',
    'top-right': 'Top Right',
    'center-left': 'Center Left',
    'center': 'Center',
    'center-right': 'Center Right',
    'bottom-left': 'Bottom Left',
    'bottom-center': 'Bottom Center',
    'bottom-right': 'Bottom Right'
  };

  return (
    <div className="mt-4">
      <h3 className="text-sm font-medium mb-2">Overlay Position</h3>
      <div className="position-selector grid grid-cols-3 gap-2">
        {positions.map((position) => (
          <Button
            key={position}
            variant="outline"
            className={`p-2 ${selectedPosition === position ? 'bg-[#FF0050] text-white hover:bg-[#FF0050]/90' : 'bg-gray-100 text-gray-700'} text-sm transition-colors`}
            onClick={() => onPositionChange(position)}
          >
            {positionNames[position]}
          </Button>
        ))}
      </div>
    </div>
  );
}
