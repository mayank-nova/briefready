/* The sentences our own model learns from. We wrote them all; none come from real clients.
   Each line is a pattern. {n} {v} {w} and so on are filled from the lists below, so one line teaches many sentences.
   firm = safe to put in a quote. ask = the client has not settled it. none = says nothing about the project.
   A test makes sure no line shares four words in a row with our test messages. */
const L = (s) => s.trim().split("\n").map((x) => x.trim()).filter(Boolean);

export const FILL = {
  n: L(`an online booking system
a contact form
a photo gallery
a search bar
a shopping cart
card payments
a members area
a login for staff
a blog
a newsletter sign up
live chat
a WhatsApp button
a map with our address
customer reviews
a donation button
an events calendar
email reminders
push notifications
a product catalogue
a price calculator
a job application form
a quote request form
a loyalty scheme
gift cards
a video section
two languages
a French version
dark mode
brochures to download
order tracking
a table reservation form
class schedules
an admin panel
stock levels
discount codes
social media links
a chatbot
a forum
a page for common questions
a wishlist
a course player
student reports
SMS reminders
a waiting list
invoices by email
a recipe index
a room availability calendar
a referral program
a subscription option
a team page with profiles
a news section
delivery tracking
a size guide
a before and after slider
a slideshow
a booking calendar
a rating system
a repair request form
a portfolio section
a virtual tour
a comparison table
a feedback form
a price list
coupons
a pop up for offers
a customer account page
a returns page
a gift wrap option
a delivery date picker
a photo upload
a progress bar
an Instagram feed
a Hindi version
a German translation`),
  v: L(`book a slot
pay by card
leave a review
send us a message
see our prices
order food
track a parcel
cancel a booking
upload a document
watch our videos
compare products
download the brochure
sign in
create a profile
share a page
filter by size
find the nearest branch
apply for a job
ask a question
renew a membership
register for an event
buy vouchers
read our articles
listen to samples
print a receipt
choose a language
check availability
reserve a seat
request a call back
rate a product
donate online
see the timings
change their order
save favourites
pick a time
follow a delivery
invite friends
earn points
read the menu
look up a doctor
post a comment
join a class
start a free trial
pay in parts
chat with us
sell their own items
report a problem
search by city
get a quote
learn a new skill
swap items`),
  w: L(`customers
visitors
people
users
parents
members
guests
patients
students
clients
buyers
staff
teachers
drivers`),
  p: L(`3
4
5
6
8
9
12
15
20
two
three
four
five
six
seven
ten`),
  m: L(`40,000
25,000
$3,000
Rs 60,000
₹35,000
55k
90k
2 lakh
£1,500
€2000
1,50,000
75,000 rupees
800 dollars
eighty thousand
two lakh
20 hazar`),
  d: L(`12 March 2027
5 April
1 June 2027
the 20th of August
July 9
30/11/2027
2027-09-15
3rd October
18 December 2027
14 May
22 January`),
  o: L(`January
February
March
April
June
August
September
October
November`),
  a: L(`Ravi
Sunita
Maria
Tom
Farah
Deepak
Mr Khan
Mrs Rao
Elena
Joseph
Priya
Sanjay`),
  c: L(`blue
green
red
navy
gold
black
white
yellow
purple
grey
pink
maroon
cream
orange
brown
silver
turquoise`),
  b: L(`bakery
dental clinic
law firm
gym
hotel
flower shop
music school
travel agency
furniture store
restaurant
garage
pet shop
salon
pharmacy
farm
bookshop
consultancy
nursery`),
};

export const PATTERNS = {
  features: { firm: L(`we need {n}
it must have {n}
{n} is a must
please include {n}
add {n}
the site needs {n}
I want {n} on the site
make sure there is {n}
it should have {n}
we definitely want {n}
{n} is required
{n}
with {n}
there has to be {n}
do not launch without {n}
hume {n} chahiye
{n} zaroor chahiye
{n} bhi chahiye
keep {n} from the current site
no {n}
we do not want {n}
leave out {n}
we won't need {n}
{n} on every page
show {n} on the home page
{w} must be able to {v}
{w} should {v}
{w} need to {v}
{w} can {v}
let {w} {v}
a way for {w} to {v}
it has to let {w} {v}
{w} must {v} without calling us
{w} {v} from their phone
a page where {w} can {v}
{w} get an email after they {v}
the main job of the site is to let {w} {v}
{w} log in to {v}
sab {w} {v} kar sake
{n} is essential
{n} is agreed
we have decided on {n}
go ahead with {n}
yes to {n}
our customers rely on {n}
{n} is part of the job
you have to build {n}
include {n} from day one
remove {n}
without {n}
never show {n}
all pages have {n}
the most important thing is {n}`), ask: L(`maybe {n}
perhaps {n}
{n} would be nice
possibly {n} later
not sure about {n}
we are thinking about {n}
{n} if the budget allows
{n} if there is time
we might want {n}
my friend says we should have {n}
our accountant suggested {n}
someone told us to add {n}
do we need {n}?
can you add {n}?
is {n} possible?
{n} could be good
we have not decided about {n}
still discussing {n}
{n} is something for next year
{n} in phase two
wondering whether {n} makes sense
I like the idea of {n}
ideally {n}
either {n} or {n}
{n} is optional
a competitor has {n}
the team is split on {n}
{n} shayad
{n} baad mein dekhenge
would love {n} one day
toying with {n}
{n}, but only if it is cheap
not convinced we need {n}
some of us want {n}
{n} is on our wish list
let me check with my partner about {n}
we will see about {n}
what do you think of {n}?
in two minds about {n}
{n} depends on the price
hoping for {n}
we talked about {n} but nothing is agreed
{n} sounds interesting
our marketing person is keen on {n}
the owner has not said yes to {n}
{n} is not a priority
{n} would be a bonus
my son wants {n}
could {w} {v}?
it would be lovely if {w} could {v}
one day {w} might {v}
maybe {w} can {v}
we are debating if {w} should {v}
there is talk of {n}
if you think it helps, {n}
we keep changing our minds about {n}
we are considering {n}
{n} may come later
tempted to add {n}
{n}, though I am not certain
we are open to {n}
{n} is a nice idea
I have not made up my mind about {n}
waiting for a decision on {n}
I read that {n} helps
everyone seems to have {n} these days
{n} unless it costs too much
whether to have {n} is still open
{n} when we are bigger
{n} would make people happy, I suppose`) },
  pages: { firm: L(`{p} pages
we need {p} pages
{p} pages in total
keep it to {p} pages
exactly {p} pages
one page only
a single page
just one page
the site has {p} pages
{p} page chahiye
{p} page ki website
a home page, an about page and a prices page
pages: {p}
{p} pages, no more
{p} pages is enough
we only want {p} pages
it is a {p} page site`), ask: L(`around {p} pages
maybe {p} pages
{p} or {p} pages
a few pages
several pages
{p} to {p} pages
not sure how many pages
how many pages do we need?
you decide how many pages
as many pages as it takes
the normal pages
shayad {p} page
{p} pages or so
the page count is open
we have not counted the pages
roughly {p} pages
{p} pages, I think
some pages about our work
I guess {p} pages
{p} pages could be enough`) },
  deadline: { firm: L(`launch on {d}
live by {d}
the deadline is {d}
we open on {d}, so it must be online by then
it must be ready on {d}
go live {d}
{d} at the latest
final date {d}
{d} tak chahiye
due {d}
hand it over on {d}
it has to be online by {d}
launch date: {d}
we need it by {d}
everything must work on {d}
{d} is a hard deadline`), ask: L(`as soon as you can
asap
soon
next month
in a few weeks
before summer
by the end of the year
around {d}
ideally by {d}
{d} if possible
sometime in {o}
no rush
take your time
we have no date yet
the launch date is not fixed
before the season starts
by next Tuesday
within a month
quickly
it is urgent
when the shop is finished
after the permit arrives
we will give you the date later
early {o}
hopefully {d}
{d} would be great
how fast can you do it?
the sooner the better
the date may move
before the wedding
once the building work is over
{d} is what we are aiming for
not later than spring
mid {o}
we want to be online for the festival
abhi date pakki nahi hai
agle mahine tak
{d} but it can slip
nobody has set a launch date
whenever you have time
in Q3
the first half of {o}
in time for the holidays
when the new office is ready
sometime this year
as early as you can manage
we wait for the hall to be free`) },
  budget: { firm: L(`budget is {m}
our budget is {m}
we can pay {m}
we will pay {m}
{m} maximum
not more than {m}
{m} including everything
{m} is fixed
the total is {m}
we have {m} for this
{m} final
budget {m} hai
price agreed: {m}
spend {m} and no more
{m} is the most we can pay
{m} is our budget
the budget has been approved at {m}`), ask: L(`around {m}
about {m}
{m} to {m}
roughly {m}
somewhere near {m}
I was hoping to pay {m}
maybe {m}
{m} or so
the budget is small
it should be cheap
a fair price
money is tight
we have not set a budget
what does it cost?
we paid {m} before
another agency asked for {m}
{m} but we can stretch
budget is flexible
we do not want to spend too much
kam budget hai
not sure what this costs
let me ask finance about the money
{m} sounds about right
I think {m} is enough
ideally under {m}
something like {m}
we have little money
how much will it cost
budget ka pata nahi
my partner looks after the money
keep the cost sensible, we are small
we will talk about money later
the old one cost {m}
whatever is normal for a site like this
{m} feels fair
I would be happy with {m}
{m} is a lot for us
the money is not approved yet`) },
  content: { firm: L(`we will send the text and photos
I will write all the copy
you write the words
please write the words for us
our photographer delivers the pictures
the logo is ready
I have attached the logo
use the pictures from our instagram
all content is finished
we supply the images
take the text from our brochure
text aap likhna
photos hum denge
our designer will give you the logo file
copy the text from the old site
we have {p} photos ready
you need to arrange the photography
I will provide the pictures and the wording
the product photos are in a shared folder
we give you the articles
{a} writes the text`), ask: L(`we might have some photos
the text is not ready
photos will come later
not sure who writes the text
my nephew may take the pictures
we still have to write the content
some of the pictures are missing
could you do the writing?
do you supply photos?
we will see who does the writing
the logo is still being made
I hope to find time to write the texts
perhaps use stock photos
photos baad mein bhejenge
someone will send the pictures
the content is half done
we have not decided who makes the photos
{a} might write the text
the old photos may do`) },
  approver: { firm: L(`{a} approves the design
{a} has the final say
I approve everything
I decide
my boss signs it off
send it to {a} for sign off
our director gives the final approval
only {a} can approve changes
I will sign off the work
my wife makes the final decision
{a} approve karega
the owner approves it
{a} will check and approve it
show it to {a}, who has the last word
the final decision is mine`), ask: L(`we all decide together
someone here will approve it
the board will look at it
not sure who signs off
both partners need to agree
anyone here can approve
we will vote on it
{a} or {a} will approve
my husband and I have different opinions
I need to ask who approves
everyone wants a say
koi bhi approve kar dega
the approval process is not clear
several people have to look at it first
the partners will discuss it
{a} probably approves it
the investors want to see it too`) },
  done: { firm: L(`it is done when {w} can {v}
finished means {w} can {v}
the job is complete when {w} can {v}
we will call it done once {w} can {v} on a phone
done means all pages are live
it counts as finished when the domain points to the new site
the project ends when orders arrive in our inbox
when {w} can {v}, it is finished
the work is over once the site is online`), ask: L(`it is finished when we like it
done when it looks right
we will know it when we see it
finished when everything works well
until the team is satisfied
when it feels complete
done when it is perfect
not sure when it counts as finished
we will tell you when it is done
it is done when it is good enough`) },
  design: { firm: L(`use our brand colours, {c} and {c}
{c} and {c} only
the logo must be at the top left
use the font from our menu card
the colours are {c} and {c}
the background must be {c}
follow our brand guide
keep the same colours as the shop sign
{c} and {c} as main colours
we want {c} buttons
{c} text on a {c} background
our colours are {c} and {c}
no {c} anywhere
put the logo in the middle
{c} rang chahiye`), ask: L(`a modern look
simple and tidy
something stylish
it should look expensive
a fresh feel
make it stand out
something fun
nice and friendly
we like minimal sites
a luxury feel
professional looking
an elegant design
something eye catching
a warm look
make it attractive
I see something bold in my head
not sure about colours
maybe {c}
we like the look of apple.com
achha design chahiye
a cool look
a bit retro
classy
our taste is traditional
it should feel calm
the style should be youthful
{c} or {c}, we cannot agree
the look should be special
surprise us with the design
I want people to say wow
it should feel like a holiday
the kind of site big brands have
very trendy
a homely style
user friendly`) },
  none: { none: L(`hi there
hello
hope you are well
thanks
thank you in advance
best regards
we run a {b}
we are a small {b}
I own a {b}
my name is {a}
we started in 2012
we have been open since 1998
please call me
looking forward to your reply
let me know
see you
our current site is old
the last developer disappeared
we have three branches
how are you
sorry for the late reply
I got your number from {a}
are you free this week?
can we talk tomorrow?
our {b} is busy this time of year
it rained all day
my daughter plays football
the weather is lovely
we need a website
we want a new website for our {b}
create a site for the {b}
please redo our website
our {b} needs a new site
{b} ke liye website chahiye
I saw your work online
{a} told me about you
we sell to shops and hotels
we are a family business
our website is slow
namaste
kaise ho
the {b} belonged to my father
it is a small {b} near the station
what do you think?
does that make sense?
we have been in business for {p} years
the shop is on the main road
business is good
my English is not so good
I will explain on the phone`) },
};
