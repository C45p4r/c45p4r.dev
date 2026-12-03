/**
 * The cabin blockout: simple solids at the positions traced from T_12831, in eye
 * space, so the camera and layout can be proven before detailed modelling.
 * One component per part group.
 */
import { CentreStack } from './CentreStack';
import { Cluster } from './Cluster';
import { Dash } from './Dash';

export function Blockout() {
  return (
    <group name="cabin">
      <Dash />
      <CentreStack />
      <Cluster />
    </group>
  );
}
