/**
 * The cabin blockout: simple solids at the positions traced from T_12831, in eye
 * space, so the camera and layout can be proven before detailed modelling.
 * One component per part group.
 */
import { CentreStack } from './CentreStack';
import { Cluster } from './Cluster';
import { Console } from './Console';
import { Dash } from './Dash';
import { Door } from './Door';
import { Overhead } from './Overhead';
import { RightVent } from './RightVent';
import { Wheel } from './Wheel';

export function Blockout() {
  return (
    <group name="cabin">
      <Dash />
      <CentreStack />
      <Cluster />
      <RightVent />
      <Console />
      <Door />
      <Overhead />
      <Wheel />
    </group>
  );
}
