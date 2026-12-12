export type Filters = {year:number;city:number;area:number};
export type Row = {city:number;name:string;lat:number;lon:number;year:number;
  population:number;youth:number;income:number;seats:number;enroll:number;graduates:number;
  courses:number;institutions:number;jobs:number;wage:number;hires:number;exits:number;balance:number;
  audience:number;hiring:number;supply:number;score:number};

// Aggregate each fact before joining to preserve the municipal demographic grain.
export const analytics = `
WITH f AS (SELECT CAST(? AS INTEGER) selected_area),
e AS (
 SELECT city, year, sum(seats) seats, sum(enroll) enroll, sum(graduates) graduates,
        sum(courses) courses, sum(institutions) institutions
 FROM fat_educacao,f WHERE selected_area=0 OR area=selected_area GROUP BY city,year
), r AS (
 SELECT city, year, sum(jobs) jobs, sum(jobs*wage)/nullif(sum(jobs),0) wage
 FROM fat_rais,f WHERE selected_area=0 OR area=selected_area GROUP BY city,year
), c AS (
 SELECT city, year, sum(hires) hires,sum(exits) exits,sum(balance) balance
 FROM fat_caged,f WHERE selected_area=0 OR area=selected_area GROUP BY city,year
), base AS (
 SELECT m.*,p.year,p.population,p.youth,p.income,e.seats,e.enroll,e.graduates,e.courses,e.institutions,
        r.jobs,r.wage,c.hires,c.exits,c.balance,
        least(100.,100.*p.youth/nullif(p.population,0)/.25) AS audience,
        least(100.,100.*c.hires/nullif(r.jobs,0)/.35) AS hiring,
        100.-least(100.,100.*e.seats/nullif(p.youth,0)/(CASE WHEN f.selected_area=0 THEN .05 ELSE .02 END)) AS supply
 FROM fat_demografia p JOIN dim_municipio m USING(city)
 JOIN e USING(city,year) JOIN r USING(city,year) JOIN c USING(city,year) CROSS JOIN f
)
SELECT *, round(.35*audience+.40*hiring+.25*supply,2) score FROM base
WHERE year <= ? AND (?=0 OR city=?) ORDER BY year,name
`;
