let runningActivities = [];
let ready = false;
let statusMessage = "Loading...";
let connectlink;

let earliestDate;
let latestDate;
let maxDistance;
let minDuration;
let maxDuration;
let minPace;
let maxPace;
let minElevation;
let maxElevation;
let margin;
let timelineY;
const num_particles = 3;
const RUN_TYPES = ["Run", "TrailRun"];


function setup() {
  createCanvas(1000, 700);
  colorMode(HSB, 360, 100, 100);

  margin = 10;
  timelineY = height;

  connectlink = createA("/login", "Connect with Strava");
  connectlink.addClass("connect-link");
  const key = window.location.hash.slice(1);
  
  if(key) {
    history.replaceState(null, "", window.location.pathname);
    loadData("/data/" + key);
  } 
}


async function loadData(src){

  try{
    const res = await fetch(src);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const allActivites = await res.json();

    runningActivities = allActivites.filter(
      a => RUN_TYPES.includes(a.sport_type) && Number.isFinite(a.pace) && a.pace > 0
    );
    if(runningActivities.length === 0) {
      connectlink.show();
      return;
    }
  
    //get start and end dates
    const dates = runningActivities.map(activity =>
      new Date(activity.date).getTime()
    );
    earliestDate = Math.min(...dates);
    latestDate = Math.max(...dates);
    maxDistance = runningActivities.reduce(
      (max, activity) => Math.max(max, activity.distance),
      0
    );

    //get longest and shortest activity
    const durations = runningActivities.map(
      activity => activity.running_time
    );
    minDuration = Math.min(...durations);
    maxDuration = Math.max(...durations);

    //get min/max elevation
    const elevations = runningActivities.map(
      activity => activity.elevation
    );
    minElevation = Math.min(...elevations);
    maxElevation = Math.max(...elevations);

    //get slowest and fastest pace
    const paces = runningActivities.map(
      activity => activity.pace
    );
    minPace = Math.min(...paces);
    maxPace = Math.max(...paces);

    //filter runs with invalid paces
    runningActivities = runningActivities.filter(
    activity => Number.isFinite(activity.pace) && activity.pace > 0
    );

    ready = true;
    connectlink.hide();
    statusMessage = "";
    } catch(e) {
    console.error("Couldn't load activites", e);
    connectlink.show();
  }
}

function draw() {
  background(20);
  if(!ready) {
    return
  }

  //draw timeline
  stroke(120);
  strokeWeight(2);
  line(margin, timelineY, width - margin, timelineY);

  for(const activity of runningActivities) {
    const activityDate = new Date(activity.date).getTime();
    let x;
    if(earliestDate === latestDate){
      x = width / 2;
    } else {
      x = map(
        activityDate,
        earliestDate,
        latestDate,
        margin,
        width - margin
      );
    }

    //create verticle height from distance
    const Height = map(
      activity.distance,
      0,
      maxDistance,
      0,
      height
    );


    //set the strand color depending on the running time
    const strandColor = map(
      activity.running_time,
      minDuration,
      maxDuration,
      0,
      360
    );
    stroke(strandColor, 80, 100);

    //distort the strand using perlin noise & elevation
    const distortion = map(
      activity.elevation,
      minElevation,
      maxElevation,
      0,
      20
    );
    
    
    //draw the lines
    strokeWeight(2);
    beginShape();
    for(let y = 0; y <= Height; y+= 5){
      const noiseValue = noise(activityDate * 0.00001, y * 0.02);
      const offset = map(noiseValue, 0, 1, -distortion, distortion);
      vertex(x + offset, timelineY - y);
    }
    endShape();

    
    const speed = map(
      activity.pace,
      minPace,
      maxPace,
      1.8,
      0.4
    );

    for (let i = 0; i < num_particles; i++){
      const spacing = Height / num_particles;
      const travel = (frameCount * speed + i * spacing) % Height;
      const particleY = timelineY - travel;
      
      const noiseValue = noise(activityDate * 0.00001, travel * 0.2)
      const offset = map(
        noiseValue,
        0,
        1,
        -distortion, 
        distortion,
      );

      //draw glow around particle
      noStroke();
      fill(strandColor, 50, 100, 0.1);
      circle(x + offset, particleY, 16);
      //draw particle
      fill(strandColor, 90, 100);
      circle(x + offset, particleY, 6)
    }
  }
}