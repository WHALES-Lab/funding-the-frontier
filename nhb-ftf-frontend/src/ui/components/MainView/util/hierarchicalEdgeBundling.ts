/**
 * Hierarchical edge bundling for the citation flows of the main view, after
 *
 *   D. Holten, "Hierarchical Edge Bundles: Visualization of Adjacency Relations in Hierarchical Data",
 *   IEEE Transactions on Visualization and Computer Graphics 12(5), 2006.
 *
 * As in the paper, a link follows the path through the hierarchy between its two nodes: the points of this path are the
 * control points of a cubic B-spline. The bundling strength beta (0..1) straightens the control points (Equation 1 of
 * the paper; d3.curveBundle). The least common ancestor, the root of all groups, is left out (Section 3.2).
 *
 *   clicked topic -> its group -> impact entity type -> broader topics -> topic
 *
 * One change for this layout: the paper puts an inner node of the hierarchy in the center of its children. In a bubble
 * treemap a link would run past the nearer topics to this center and then turn back. So an inner node is put in front
 * of its topics, on the side the link comes from. This position depends on the clicked topic.
 */
import * as d3 from 'd3';

export interface Point {
  x: number;
  y: number;
}

export interface BundleNode extends Point {
  id: string;
  group: string; // The grant topics, or an impact entity type
  ancestors: string[]; // Broader topics inside the group, from the top level down to the parent
}

export interface BundleLink {
  root: BundleNode; // The clicked topic
  target: BundleNode;
}

const ENTRY_DISTANCE = 1.4; // From the center of an inner node to its entry point, relative to its radius
const MAX_ENTRY_SHARE = 0.6; // The same, relative to the distance the link comes from

const getCenter = (points: Point[]): Point => ({ x: d3.mean(points, p => p.x)!, y: d3.mean(points, p => p.y)! });
const interpolate = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const getDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Point in front of the topics of an inner node, for a link that comes from `from`. */
const getEntryPoint = (from: Point, topics: Point[]): Point => {
  const center = getCenter(topics);
  const radius = Math.max(...topics.map(t => getDistance(t, center)));
  const distance = getDistance(from, center) || 1;
  return interpolate(center, from, Math.min((ENTRY_DISTANCE * radius) / distance, MAX_ENTRY_SHARE));
};

/** Topics below every inner node on the way to `node`, from its group down. Levels that split nothing are left out. */
const getInnerNodes = (node: BundleNode, groupNodes: BundleNode[]): BundleNode[][] => {
  const inner = [groupNodes];
  node.ancestors.forEach((name, level) => {
    const parent = inner[inner.length - 1];
    const topics = groupNodes.filter(n => node.ancestors.slice(0, level + 1).every((a, i) => n.ancestors[i] === a));
    if (topics.length > 1 && topics.length < parent.length) inner.push(topics);
  });
  return inner;
};

/** Control points of every link, from its root to its target, in the order of `links`. */
export const getControlPoints = (nodes: BundleNode[], links: BundleLink[]): Point[][] => {
  const groups = d3.group(nodes, n => n.group);
  const centers = new Map(Array.from(groups, ([group, members]) => [group, getCenter(members)]));
  const innerNodes = new Map(nodes.map(n => [n, getInnerNodes(n, groups.get(n.group)!)]));

  return links.map(({ root, target }) => {
    const [group, ...topics] = innerNodes.get(target)!;
    const groupEntry = getEntryPoint(root, group);
    // The group of the clicked topic: only a light pull to its center, or links to the outside would first turn inwards
    const start = interpolate(interpolate(root, groupEntry, 0.5), centers.get(root.group)!, 0.2);

    const points: Point[] = [root, start, groupEntry];
    topics.forEach((topic) => {
      const from = points[points.length - 1];
      // Halfway to the direct way, so that a branch does not turn back to a topic at the edge
      points.push(interpolate(getEntryPoint(from, topic), interpolate(from, target, 0.5), 0.5));
    });
    return [...points, target];
  });
};

/** SVG path of a link; `beta` is the bundling strength, from 0 (straight lines) to 1 (tight bundles). */
export const toBundledPath = (controlPoints: Point[], beta: number): string =>
  d3.line<Point>().x(p => p.x).y(p => p.y).curve(d3.curveBundle.beta(beta))(controlPoints)!;
