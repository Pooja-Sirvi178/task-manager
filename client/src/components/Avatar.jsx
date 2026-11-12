// client/src/components/Avatar.jsx
import { initials } from '../utils/format';

// The same name always gets the same colour
const hue = (name = '') => [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 360;

export default function Avatar({ name, size = 32 }) {
  return (
    <span
      className="avatar"
      title={name}
      style={{ width: size, height: size, fontSize: size * 0.4, background: `hsl(${hue(name)} 55% 45%)` }}
    >
      {initials(name)}
    </span>
  );
}