import * as d3 from 'd3';
import _ from 'lodash';
import * as planck from 'planck-js'; // "planck-js": "^0.3.31", [abandon] "^0.1.34"
import { MainViewTypes } from '../../../../types/data';

// Compact layout, using force-directed
export const getCircleCentroid = (circles: any) => {
    let circleMassSum = 0;
    const centroid = planck.Vec2.zero();

    // Iterate over the circles to compute the centroid:
    circles.forEach(function(circle: any) {
        // For each circle, its mass is calculated as the area of the circle (πr^2) because mass is proportional to the area for uniform density circles.
        const circleMass = circle.r * circle.r * Math.PI;

        // This mass is added to the total mass sum, and the circle's contribution to the centroid's coordinates is accumulated by multiplying the circle's coordinates by its mass (effectively a weighted sum).
        circleMassSum += circleMass;
        centroid.x += circle.x * circleMass;
        centroid.y += circle.y * circleMass;
    });

    // Normalize the centroid coordinates: After summing, the centroid's coordinates are divided by the total mass to get the average position, yielding the centroid of the circles.
    centroid.mul(1.0/circleMassSum);

    // Return the centroid: The function returns the calculated centroid vector.
    return centroid;
};
export const getLayerClusters = (hierarchyRoot: any, layerDepth: number, padding: number) => {
    const clusters: any = [];

    // Selects nodes from the hierarchy that are exactly at the given layerDepth
    const layerNodes = hierarchyRoot.descendants().filter(function(candidate: any) {
        return candidate.depth === layerDepth;
    });

    // Iterate over these nodes to form clusters:
    layerNodes.forEach(function(node: any) {
        // For each node found,

        // It gets the descendants of that node which do not have any children (i.e., leaf nodes) to form a cluster of nodes.
        const clusterChildren = node.descendants().filter(function(candidate: any) {
            return !candidate.children;
        });

        // It identifies the cluster's parent node, which is the ancestor of the current node that is also at the specified layerDepth.
        const clusterParent = node.ancestors().filter(function(ancestor: any) {
            return ancestor.depth === layerDepth;
        })[0];

        // For each node in the cluster, it calculates padding for its contour and a kind of layout spacing (referred to as planckPadding in the code), based on the depth difference between the node and its cluster parent, and applies an additional padding for spacing between clusters if there are multiple nodes in the cluster.
        clusterChildren.forEach(function(node: any) {
            const interClusterSpacing = clusterChildren.length === 1 ? 0 : padding / 2.0; // For single circle: No padding, since it has no contour.
            node.contourPadding = (node.depth - clusterParent.depth) * padding;
            node.planckPadding = (node.depth - clusterParent.depth) * padding + interClusterSpacing;
        });

        clusters.push({
            nodes: clusterChildren, // node: actually is the children of the cluster
            parent: clusterParent
        });
    });

    return clusters;
};
export const createClusterBody = (layerCluster: any, world: any) => {
    // Calculate the centroid of the cluster: It uses the getCircleCentroid() function to find the geometric center (centroid) of all the circles in the layerCluster. This centroid acts as the position around which the cluster's circles are arranged.
    const bodyCentroid = getCircleCentroid(layerCluster.nodes);

    // Create a dynamic body in the physics world: A dynamic body, which can move and interact with other bodies under physics simulation, is created at the position of the calculated centroid (bodyCentroid). This body represents the entire cluster in the physics simulation.
    const body = world.createDynamicBody(bodyCentroid);

    const circleFD = {
        density: 1.0,
        friction: 0.00001
    };

    // Add each circle as a fixture to the body: For each circle in the cluster:
    layerCluster.nodes.forEach(function(circle: any) {
        // The circle's [global position] is converted to a planck.Vec2 object.
        const centerGlobal = planck.Vec2(circle.x, circle.y);

        // The circle's [local position] relative to the body's centroid is calculated by subtracting the centroid's position from the circle's global position.
        // This step is crucial because, in the physics simulation, the body's position is its centroid, and fixtures (circles) must be positioned relative to this point.
        const centerLocal = centerGlobal.sub(bodyCentroid);

        // A circular fixture is created with (1) the local center and (2) the circle's radius, which is adjusted by adding circle.planckPadding.
        // This padding likely accounts for additional spacing to prevent overlaps or to ensure there's a buffer between circles in the simulation. The fixture is added to the dynamic body with the previously defined density and friction properties.
        const fixture = body.createFixture(planck.Circle(centerLocal, circle.r + circle.planckPadding), circleFD);

        // Each fixture is associated with its corresponding circle data (setUserData(circle)), allowing for easy reference back to the original data object when needed, such as after the simulation to update positions.
        fixture.setUserData(circle);
    });

    // Return completed body.
    // Return the dynamic body: After all circles are added as fixtures, the dynamic body, now representing the cluster, is returned. This body is then integrated into the physics world's simulation, participating in interactions according to the physics engine's rules.
    return body;
};
export const layoutClusters = (hierarchyRoot: any, layerClusters: any, centroid: any) => {
    // Create a physics world: A new physics world is created with zero gravity (gravity: planck.Vec2(0,0)), suitable for simulating forces among objects in a 2D space without gravitational pull.
    const world = planck.World({
        gravity: planck.Vec2(0, 0)
    });

    // Create bodies for groups.
    // Create physics bodies for clusters: Iterates through each layer cluster to create a physical body representation in the physics world for each cluster. The createClusterBody function (not provided) likely sets up these bodies with properties (such as position and possibly mass) derived from the clusters.
    const layerClusterBodies: any[] = [];
    layerClusters.forEach(function(layerCluster: any) {
        layerClusterBodies.push(createClusterBody(layerCluster, world));
    });

    // Create attractor.
    // Create an attractor body: A static body is created at the centroid position. This body acts as a point of attraction for the cluster bodies.
    const attractorBody = world.createBody(planck.Vec2(centroid.x, centroid.y));

    // Create joints between layerClusterBodies and attractor.
    // Create joints to simulate attraction: For each cluster body, a distance joint is created between the body and the attractor body. The joint's properties (like frequencyHz and dampingRatio) are configured to control the elasticity and damping of the simulated attraction, with the aim of minimizing overlaps among the clusters.
    layerClusterBodies.forEach((layerClusterBody) => {
        const distanceJoint = planck.DistanceJoint( { // https://github.com/piqnt/planck.js/blob/master/docs/api/classes/distancejoint.md
                frequencyHz : 0.9, // Nodes may still overlap in large datasets
                dampingRatio : 0.001
            },
            attractorBody,
            layerClusterBody,
            attractorBody.getPosition(),
            layerClusterBody.getPosition()
        );
        // @ts-ignore
        distanceJoint.m_length = 0; // Set the length to zero as it's calculated as the distance between the anchors (works around a planck-js bug).
        world.createJoint(distanceJoint);
    });

    const timestep = 1.0 / 60.0;
    const velocityIterations = 6;
    const positionIterations = 2;

    // Simulation loop.
    // Run the simulation: The world is stepped through a number of iterations (1000 in this case) to allow the physics simulation to stabilize. The time step and iteration counts are chosen based on common physics simulation practices for games and simulations.
    for (let i = 0; i < 1000; ++i) {
        // Instruct the world to perform a single step of simulation.
        // It is generally best to keep the time step and iterations fixed.
        world.step(timestep, velocityIterations, positionIterations);
    }

    // Write results back to hierarchy.
    // Apply simulation results: After the simulation, the new positions of the bodies (representing clusters) are read back from the physics world. Each body's position is updated based on the simulation results, effectively rearranging the clusters around the centroid in a manner that reduces overlap and presumably achieves a visually appealing layout.
    const leafNodes_UpdatedXY: any = [];
    for (let body = world.getBodyList(); body; body = body.getNext()) {

        for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
            // Fixture is defined in function createClusterBody()

            if (fixture.getShape().getType() === planck.Circle.TYPE) {
                // @ts-ignore
                const center = body.getWorldPoint(fixture.getShape().getCenter()); // Calculate the circle's center in world coordinates
                const rawCircle: any = fixture.getUserData(); // Retrieve the original data object. This line fetches the user data associated with the fixture. When creating fixtures, it's possible to attach arbitrary data to them using setUserData. Here, it's assumed that each fixture has a corresponding data object (rawCircle) that represents the circle's original properties (such as its position before the simulation).

                // Adjust cluster positions in the hierarchy: For each fixture (representing a circle in a cluster), its new position is calculated based on the simulation's outcomes, and the corresponding data object (rawCircle) is updated with these new coordinates.
                // The code then updates the rawCircle object with the new coordinates (center.x and center.y) obtained from the simulation. This effectively syncs the circle's visual representation with its latest position as determined by the physics engine.
                const rawCircleCopy = _.cloneDeep(rawCircle);
                rawCircleCopy.x = center.x; // Update the circle's position based on simulation outcomes
                rawCircleCopy.y = center.y;

                // Add data update in React+TS
                // Add all leaf nodes here first, then update the state together outside the for-loop
                leafNodes_UpdatedXY.push(rawCircleCopy);

                // Summary: the final output of the layout is updating circle positions: For each fixture (circle), the function calculates its new position in the world coordinates and updates the corresponding rawCircle data object with these new coordinates. This step is critical because it translates the simulated physical positions back into data that can be used for visual representation.
                // Visual representation synchronization: By updating the rawCircle objects with new positions, the layoutClusters() function ensures that the visualization (which relies on these data objects for drawing circles or clusters) accurately reflects the latest arrangement as determined by the physics simulation. This means that the visual layout of clusters and circles seen by the user is directly influenced by the simulated physical interactions and movements.
            }
        }
    }

    // Update hierarchyRoot data (with new (x, y) coordinates for each leaf nodes)
    const updateNode = (node: any, leafNodes_UpdatedXY: any): any => {
    if (node.children && node.children.length > 0) {
        // Recursively update children
        const updatedChildren = node.children.map((child: any) => updateNode(child, leafNodes_UpdatedXY));

        const updatedNonLeafNode = _.cloneDeep(node);
        updatedNonLeafNode.children = updatedChildren;
        return updatedNonLeafNode;
    } else {
        // It's a leaf node, check if there's an update in updatedLeafNodes
        const update = leafNodes_UpdatedXY.find((leafNode: any) => leafNode.data.name === node.data.name);

        if (update) {
        // Return a new node object with updated x, y values
        const updatedNode = node;
        updatedNode.x = update.x;
        updatedNode.y = update.y;

        return updatedNode;
        }
        // No update found for this node, return it as is
        return node;
    }
    };
    const hierarchyRootCopy = _.cloneDeep(hierarchyRoot);
    const updatedHierarchyRoot = updateNode(hierarchyRootCopy, leafNodes_UpdatedXY);

    return updatedHierarchyRoot;
};
export const lp = (hierarchyRoot: any, padding: number) => {
    // `hierarchyRoot` has every field except `uncertainty`

    let hierarchyRoot_updated = hierarchyRoot;
    for (let layerDepth = hierarchyRoot.height - 1; layerDepth >= 0; layerDepth--) {
        // For each layer:

        // Get clusters of circles on this layer.
        const layerClusters = getLayerClusters(hierarchyRoot_updated, layerDepth, padding);

        // It then prepares to layout these clusters by first sorting them based on their parent's parent (this could be for ensuring a logical spatial arrangement that respects the hierarchical structure).
        // Sort clusters by parents parent, to set correct center of attraction for bodies.
        let pps: any[] = [];
        layerClusters.forEach(function(cluster: any) {
            pps.push(cluster.parent.parent);
        });
        // Unique parent's parents (pps) are identified to avoid duplicate processing.
        pps = _.uniq(pps);

        // Do the layout.
        // For each unique parent's parent, it filters clusters belonging to it, aggregates their nodes into a list, calculates a centroid for these nodes, and then lays out the clusters around this centroid.
        if (pps.length > 0 && pps[0] !== null) {
        pps.forEach((pp) => {
            const currentPPClusters = layerClusters.filter(function(cluster: any) {
                return cluster.parent.parent.data.name === pp.data.name; // The values of data and children can differ
            });

            let circleList: any[] = [];
            currentPPClusters.forEach(function(cluster: any) {
                circleList = circleList.concat(cluster.nodes);
            });
            const centroid = getCircleCentroid(circleList);

            hierarchyRoot_updated = layoutClusters(hierarchyRoot_updated, currentPPClusters, centroid);
        });
        }
    }

    return hierarchyRoot_updated;
};

// Calc contour
type Vec2Type = {
    x: number;
    y: number;
    distance: (vec: Vec2) => number;
    sub: (vec: Vec2) => Vec2;
    add: (vec: Vec2) => Vec2;
    scale: (scale: number) => Vec2;
    angle: (vec: Vec2) => number;
    magnitude: () => number;
    toUnitVector: () => Vec2;
}
class Vec2 implements Vec2Type {
    public x: number;
    public y: number;

    constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    }

    public distance(vec: Vec2): number {
    const deltaX = this.x - vec.x;
    const deltaY = this.y - vec.y;
    return Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    }

    public sub(vec: Vec2): Vec2 {
    return new Vec2(this.x - vec.x, this.y - vec.y);
    }

    public add(vec: Vec2): Vec2 {
    return new Vec2(this.x + vec.x, this.y + vec.y);
    }

    public scale(scale: number): Vec2 {
    return new Vec2(this.x * scale, this.y * scale);
    }

    public angle(vec: Vec2): number {
    let result = Math.atan2(vec.y, vec.x) - Math.atan2(this.y, this.x);
    if (result < 0) result += 2 * Math.PI;
    return result;
    }

    public magnitude(): number {
    return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    public toUnitVector(): Vec2 {
    return this.scale(1.0 / this.magnitude());
    }
}
type CircleType = {
    center: Vec2;
    radius: number;
    intersects: (circle: Circle) => boolean;
    intersectionPoints: (circle: Circle) => Vec2[];
}
class Circle implements CircleType {
    public center: Vec2;
    public radius: number;

    constructor(x: number, y: number, radius: number) {
    this.center = new Vec2(x, y);
    this.radius = radius;
    }

    // See: http://paulbourke.net/geometry/circlesphere/
    public intersects(circle: Circle): boolean {
    const distance = this.center.distance(circle.center);

    // Circles are to far from each other.
    if (distance > this.radius + circle.radius) return false;

    // One circle is contained in the other.
    if (distance < Math.abs(this.radius - circle.radius)) return false;

    // Circles intersect.
    return true;
    }

    public intersectionPoints(circle: Circle): Vec2[] {
    const P0 = this.center;
    const P1 = circle.center;

    const d = P0.distance(P1);
    const a = (this.radius * this.radius - circle.radius * circle.radius + d * d) / (2 * d);
    const h = Math.sqrt(this.radius * this.radius - a * a);

    const P2 = P1.sub(P0).scale(a / d).add(P0);

    const x3 = P2.x + h * (P1.y - P0.y) / d;
    const y3 = P2.y - h * (P1.x - P0.x) / d;
    const x4 = P2.x - h * (P1.y - P0.y) / d;
    const y4 = P2.y + h * (P1.x - P0.x) / d;

    return [new Vec2(x3, y3), new Vec2(x4, y4)];
    }
}
class Arc {
    center: Vec2;
    startAngle: number;
    endAngle: number;
    radius: number;

    constructor(x: number, y: number, startAngle: number, endAngle: number, radius: number) {
    this.center = new Vec2(x, y); // Assuming Vec2 is a class with a constructor
    this.startAngle = startAngle;
    this.endAngle = endAngle;
    this.radius = radius;
    }
}
// Get index and intersection point of next circle on border, in counter-clockwise direction.
// The parameter 'direction' points into the direction, where the first intersection with current circle was found.
export const getNextClockwiseIntersection = (
  currentCircleIndex: number,
  circleArray: Circle[],
  direction: any
): MainViewTypes.Intersection | undefined => {
    const currentCircle = circleArray[currentCircleIndex];
    const allIntersections: MainViewTypes.Intersection[] = [];

    for (let i = 0; i < circleArray.length; i++) {
        if (!(i === currentCircleIndex)) {
            if (circleArray[i].intersects(circleArray[currentCircleIndex])) {
                const intersectionPoints = circleArray[i].intersectionPoints(circleArray[currentCircleIndex]);
                // Store intersection points and index of corresponding circle
                allIntersections.push({
                    'intersectionPoint': intersectionPoints[0],
                    'circleIndex': i
                });
                allIntersections.push({
                    'intersectionPoint': intersectionPoints[1],
                    'circleIndex': i
                });
            }
        }
    }

    let smallestAngle = 7; // Init with max angle (> 2*PI).
    let intersectionWithSmallestAngle: MainViewTypes.Intersection | undefined = undefined; // Init as undefined.
    allIntersections.forEach(function (intersection) {
        const angle = direction.angle(intersection.intersectionPoint.sub(currentCircle.center));

        if (angle > FLOATINGPOINT_EPSILON && angle < smallestAngle) {
            smallestAngle = angle;
            intersectionWithSmallestAngle = intersection;
        }
    });

    return intersectionWithSmallestAngle;
};
// Get ring of circles that defines the outer border, together with the corresponding intersection points.
const FLOATINGPOINT_EPSILON = 0.00001;
export const getOuterCircleRing = (circles: Circle[], curvature: number) => {
    // Create deep copy of circles, as they are modified in the next steps.
    const circlesEnlarged = circles.map(circle => {
    const circleCopy = _.cloneDeep(circle);
    circleCopy.radius = circleCopy.radius + curvature;
    return circleCopy;
    });

    // Find index of the leftmost circle.
    let leftmostCircleIndex = 0;
    for (let i = 1; i < circlesEnlarged.length; i++) {
        if (circlesEnlarged[i].center.x - circlesEnlarged[i].radius < circlesEnlarged[leftmostCircleIndex].center.x - circlesEnlarged[leftmostCircleIndex].radius) {
            leftmostCircleIndex = i;
        }
    }

    // Get the outer ring of circles.
    const outerCircleRing: any[] = [];
    let index = leftmostCircleIndex;
    let referenceDirection = new Vec2(-1, 0);
    while (true) {
        const intersection = getNextClockwiseIntersection(index, circlesEnlarged, referenceDirection);
        if (intersection === undefined)
            break;

        index = intersection.circleIndex;
        const circle = circles[index];
        referenceDirection = intersection.intersectionPoint.sub(circle.center);

        if (outerCircleRing[0] && index === outerCircleRing[0].circleIndex && intersection.intersectionPoint.distance(outerCircleRing[0].intersectionPoint) < FLOATINGPOINT_EPSILON) {
            break;
        }

        outerCircleRing.push({
            'circle': circle,
            'intersectionPoint': intersection.intersectionPoint,
            'circleIndex': index
        });
    }

    return outerCircleRing;
};
// Generate arcs that describe the outer border of circles.
export const generateCircleArcs = (outerCircleRing: any) => {
    const arcs = [];

    for (let i = 0; i < outerCircleRing.length; i++) {
        const circle = outerCircleRing[i].circle;
        const firstIntersection = outerCircleRing[i].intersectionPoint;
        const secondIntersection = outerCircleRing[(i + 1) % outerCircleRing.length].intersectionPoint;

        const centerToFirstIntersection = firstIntersection.sub(circle.center);
        const centerToSecondIntersection = secondIntersection.sub(circle.center);
        const arcStartAngle = new Vec2(0, -1).angle(centerToFirstIntersection);
        const arcEndAngle = new Vec2(0, -1).angle(centerToSecondIntersection);

        arcs.push(new Arc(circle.center.x, circle.center.y, arcStartAngle, arcEndAngle, circle.radius));
    }

    return arcs;
};
// Generate tangent arcs that fill the space between circle arcs.
export const generateTangentArcs = (outerCircleRing: any[], curvature: number) => {
    const arcs = [];

    for (let i = 0; i < outerCircleRing.length; i++) {
        const intersection = outerCircleRing[i].intersectionPoint;
        const firstCircle = outerCircleRing[(i > 0) ? i - 1 : outerCircleRing.length - 1].circle;
        const secondCircle = outerCircleRing[i].circle;

        const intersectionToFirstCenter = firstCircle.center.sub(intersection);
        const intersectionToSecondCenter = secondCircle.center.sub(intersection);
        const arcEndAngle = new Vec2(0, -1).angle(intersectionToFirstCenter);
        const arcStartAngle = new Vec2(0, -1).angle(intersectionToSecondCenter);

        arcs.push(new Arc(intersection.x, intersection.y, arcStartAngle, arcEndAngle, curvature));
    }

    return arcs;
};
export const transformPath = (d: string, transformX: number, transformY: number): string => {
    // Splitting the input path data to extract the coordinates
    const parts = d.split('A');
    const move_to = parts[0].slice(1); // Removes the leading 'M'
    const arc_to1 = parts[1];
    const arc_to2 = parts[2].slice(0, -1); // Removes the trailing 'Z'

    // Extracting coordinates from the move_to command
    const [start_x, start_y] = move_to.split(',').map(Number);

    // Applying the transformation
    const transformed_start_x = start_x + transformX;
    const transformed_start_y = start_y + transformY;

    // Splitting the arc commands to apply transformations separately
    const arc_params1 = arc_to1.split(',');
    const [arc_end_x1, arc_end_y1] = arc_params1.slice(-2).map(Number);
    const transformed_arc_end_x1 = arc_end_x1 + transformX;
    const transformed_arc_end_y1 = arc_end_y1 + transformY;

    const arc_params2 = arc_to2.split(',');
    const [arc_end_x2, arc_end_y2] = arc_params2.slice(-2).map(Number);
    const transformed_arc_end_x2 = arc_end_x2 + transformX;
    const transformed_arc_end_y2 = arc_end_y2 + transformY;

    // Reconstructing the path with transformations applied
    return `M${transformed_start_x},${transformed_start_y}A${arc_params1.slice(0, -2).join(',')},${transformed_arc_end_x1},${transformed_arc_end_y1}A${arc_params2.slice(0, -2).join(',')},${transformed_arc_end_x2},${transformed_arc_end_y2}Z`;
};
export const parseTranslate = (transformString: string): { transformX: number; transformY: number } => {
    const regex = /translate\(([^,]+),([^)]+)\)/;
    const match = transformString.match(regex);

    if (match) {
    const transformX = parseFloat(match[1]);
    const transformY = parseFloat(match[2]);
    return { transformX, transformY };
    }

    // Return default values if parsing fails
    return { transformX: 0, transformY: 0 };
};
export const arcsToPaths = (arcs: any) => {
    const paths: any[] = [];
    const arcGen = d3.arc();

    arcs.forEach(function (arc: any) {
        let startAngleTemp = arc.startAngle;

        if (startAngleTemp > arc.endAngle) {
            startAngleTemp -= 2 * Math.PI;
        }

        paths.push({
            d: arcGen({
                innerRadius: arc.radius,
                outerRadius: arc.radius,
                startAngle: startAngleTemp,
                endAngle: arc.endAngle
            }),
            transform: 'translate(' + arc.center.x + ',' + arc.center.y + ')'
        });
    });

    return paths;
};
export const parsePath = (
  path: string
): { startPoint: [number, number]; endPoint: [number, number]; numbers: number[] } => {
    // Function to parse the start and end points of a path
    const numbers = path.match(/[-\d.]+/g)?.map(Number) ?? [];
    const startPoint: [number, number] = [numbers[0], numbers[1]];
    const endPoint: [number, number] = [numbers[numbers.length - 2], numbers[numbers.length - 1]];
    return { startPoint, endPoint, numbers };
};
export const swapStartAndEndPoint = (
  path: string,
  currStartPoint: [number, number],
  currEndPoint: [number, number],
  currPointNumbers: number[]
) => {
    const swapElements = (arr: number[]) => {
    [arr[0], arr[arr.length - 2]] = [arr[arr.length - 2], arr[0]];
    [arr[1], arr[arr.length - 1]] = [arr[arr.length - 1], arr[1]];
    return arr;
    };
    const swappedPointNumbers = swapElements(currPointNumbers);
    const swappedPath = `M${swappedPointNumbers[0]},${swappedPointNumbers[1]} A ${swappedPointNumbers[2]},${swappedPointNumbers[3]},${swappedPointNumbers[4]},${swappedPointNumbers[5]},${swappedPointNumbers[6]},${swappedPointNumbers[7]},${swappedPointNumbers[8]}`;

    return swappedPath;
};
export const removeSecondACommand = (d: string, pathIdx: number): string => {
    // Remove the second A info (reflow) in each path (enable filling colors for contours)
    const parts = d.split('A');
    if (parts.length > 2) {
    const modifiedD = `${parts[0]}A${parts[1]} `;
    return modifiedD;
    }
    return d; // Return original if less than 2 'A' commands
};
export const removePathReflow = (dPathList: { d: string; transform: string; label: string; }[]) => {
    const pathListUpdated = dPathList.map((path, pathIdx: number) => {
    return {
        d: removeSecondACommand(path.d, pathIdx),
        transform: path.transform,
        label: path.label
    };
    });
    return pathListUpdated;
};
export const contour = (nodes: any, curvature: number) => {

    // Generate outer ring list
    const circles: Circle[] = [];
    nodes.forEach((node: any) => {
        circles.push(new Circle(node.x, node.y, node.r + node.contourPadding)); // Add circles with radius increased by padding. This generates the spacing between circle and contour.
    });
    const outerCircleRing = getOuterCircleRing(circles, curvature);

    // Generate [arc parameters], based on this outer ring
    let arcs: Arc[] = [];
    const circleArcs: Arc[] = arcs.concat(generateCircleArcs(outerCircleRing));
    const tangentArcs: Arc[] = arcs.concat(generateTangentArcs(outerCircleRing, curvature));
    arcs = circleArcs.concat(tangentArcs);

    // Generate paths, based on arc parameters
    const arcToPath_withTransform = (arcs: Arc[]) => {
    const paths = arcsToPaths(arcs);
    const pathsTransformed = paths.map(arc => {
        const { transformX, transformY } = parseTranslate(arc.transform);
        const newPath = transformPath(arc.d, transformX, transformY);
        return {
        d: newPath,
        transform: 'translate(0,0)',
        label: '',
        };
    });

    return pathsTransformed;
    };
    let circleArcPathList = arcToPath_withTransform(circleArcs);
    let tangentArcPathList = arcToPath_withTransform(tangentArcs);

    // Post process-2: add arc label to path: 'circle-arc' vs. 'tangent-arc'
    circleArcPathList = circleArcPathList.map(path => {
    return {
        d: path.d,
        transform: 'translate(0,0)',
        label: 'circle-arc'
    };
    });
    tangentArcPathList = tangentArcPathList.map(path => {
    return {
        d: path.d,
        transform: 'translate(0,0)',
        label: 'tangent-arc'
    };
    });
    // Post process-3: remove reflow
    circleArcPathList = removePathReflow(circleArcPathList);
    tangentArcPathList = removePathReflow(tangentArcPathList);

    // Post process-4: for tangentArcPathList: (1) switch start and end points (2) transform sweep-flag from 1 to 0
    const switchAndFlipTangentArcPathList = (
    tangentArcPathList: { d: string; transform: string; label: string; }[]
    ): { d: string; transform: string; label: string; }[] => {
    // TangentArcPathList: switch start and end points
    const tangentArcPathListSwitched = tangentArcPathList.map((path, idx) => {
        const parsedPathData = parsePath(path.d);
        const startPoint = parsedPathData.startPoint;
        const endPoint = parsedPathData.endPoint;
        const numbers = parsedPathData.numbers;
        const swappedPath = swapStartAndEndPoint(path.d, startPoint, endPoint, numbers);
        return {
        d: swappedPath,
        transform: path.transform,
        label: path.label
        };
    });

    // Transform sweep-flag from 1 to 0
    const tangentArcPathListSwitchedFlipped = tangentArcPathListSwitched.map(path => {
        const pathDFlipped = path.d.replace(/0,0,1/g, '0,0,0');
        return {
        d: pathDFlipped,
        transform: path.transform,
        label: path.label,
        };
    });

    return tangentArcPathListSwitchedFlipped;
    };
    tangentArcPathList = switchAndFlipTangentArcPathList(tangentArcPathList);

    // Combine all paths into a single path
    // CircleArcPathList & tangentArcPathList must be interleaved to form a clockwise closed path
    const concatTwoPathTypes = (
    circleArcPathList: { d: string; transform: string; label: string; }[],
    tangentArcPathList: { d: string; transform: string; label: string; }[],
    ): { d: string; transform: string; label: string; }[] => {
    const allArcPathList: { d: string; transform: string; label: string; }[] = [];
    for (let i = 0; i < circleArcPathList.length; i++) {
        allArcPathList.push(circleArcPathList[i]);

        if (i < circleArcPathList.length - 1) {
        allArcPathList.push(tangentArcPathList[i+1]);
        } else {
        allArcPathList.push(tangentArcPathList[0]);
        }
    }

    return allArcPathList;
    };
    let allArcPathList = concatTwoPathTypes(circleArcPathList, tangentArcPathList);

    // Post process-5:
    // For non-first points: remove the start point coordinates before A ("M....") (since they are the end point coordinates of the previous point)
    allArcPathList = allArcPathList.map((arcPathData, idx) => {
    let dPath = arcPathData.d;
    if (idx !== 0) {
        dPath = dPath.replace(/M.*?A/, 'A');
    } else {
        // Pass
    }
    return {
        d: dPath,
        transform: arcPathData.transform,
        label: arcPathData.label,
    };
    });

    // Combine path
    let combinedPathD = '';// If arc is empty, return d = ''
    if (allArcPathList.length > 0) {
    combinedPathD = allArcPathList.map(path => path.d).join(' ') + 'Z';
    }

    return {
    d: combinedPathD,
    transform: 'translate(0,0)',
    };
};
export const contourHierarchy = (hierarchyRoot: any, padding: number, curvature: number) => {
    let contours: any[] = [];

    for (let layerDepth = hierarchyRoot.height - 1; layerDepth >= 0; layerDepth--) {
        // Get clusters of circles on this layer.
        const layerClusters = getLayerClusters(hierarchyRoot, layerDepth, padding);

        // Create contour for each cluster.
        layerClusters.forEach((cluster: any) => {
            // Recursively to find parent node (with depth === 1)name and depth
            let currentNode = cluster;
            while (currentNode.parent && currentNode.parent.depth !== 1) {
                currentNode = currentNode.parent;
            }
            let parentNodeData: any = {};
            if (currentNode.parent) {
                parentNodeData = {
                    name: currentNode.parent.data.name,
                    type: currentNode.parent.data.type,
                    depth: currentNode.parent.depth, // depth === 1 is the entity type level
                };
            } else {
                parentNodeData = {
                    name: 'root\'s root',
                    type: '',
                    depth: -1, // depth === 1 is the entity type level
                };
            }

            // Generate contour for each cluster
            const generatedContour = contour(cluster.nodes, curvature);

            contours = contours.concat({
                d: generatedContour.d,
                transform: generatedContour.transform,
                'parent_entity_type': parentNodeData.name,
            });
        });
    }

    return contours;
};
