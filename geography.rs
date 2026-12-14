//! Geographical distance helpers. Coordinates are degrees; returned distance is km.
use std::f64::consts::PI;
fn radians(degrees:f64)->f64{degrees*PI/180.0}
pub fn haversine_km(lat1:f64,lon1:f64,lat2:f64,lon2:f64)->f64{
    let d_lat=radians(lat2-lat1);let d_lon=radians(lon2-lon1);
    let a=(d_lat/2.0).sin().powi(2)+radians(lat1).cos()*radians(lat2).cos()*(d_lon/2.0).sin().powi(2);
    6371.0*2.0*a.sqrt().atan2((1.0-a).max(0.0).sqrt())
}
#[cfg(test)] mod tests{use super::*;#[test]fn identical_points_have_zero_distance(){assert_eq!(haversine_km(17.385,78.4867,17.385,78.4867),0.0);}}
