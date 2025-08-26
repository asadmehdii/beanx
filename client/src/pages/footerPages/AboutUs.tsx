import React from 'react';
import { Link } from 'wouter';
import Footer from '@/components/Footer';

export default function AboutUs() {
  return (
    <div style={{
      backgroundColor: '#eef2ff', 
      color: '#1f2937',
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Header */}
      <header style={{
        backgroundColor: '#111827',
        color: 'white',
        padding: '1rem 0',
        borderBottom: '1px solid #374151'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0 1rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <Link href="/" style={{
              fontSize: '1.5rem',
              fontWeight: 'bold',
              color: 'white',
              textDecoration: 'none'
            }}>
              BeanX
            </Link>
          </div>
          
          <nav>
            <ul style={{
              display: 'flex',
              listStyle: 'none',
              gap: '1.5rem',
              margin: 0,
              padding: 0
            }}>
              <li>
                <Link href="/" style={{color: 'white', textDecoration: 'none'}}>
                  Home
                </Link>
              </li>
              <li>
                <Link href="/upload" style={{color: 'white', textDecoration: 'none'}}>
                  Upload
                </Link>
              </li>
              <li>
                <Link href="/auth" style={{color: 'white', textDecoration: 'none'}}>
                  Login
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      
      {/* Main content */}
      <main style={{
        flexGrow: 1,
        padding: '2rem 0',
        backgroundColor: '#eef2ff'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0 1rem'
        }}>
          <h1 style={{
            fontSize: '2rem',
            fontWeight: 'bold',
            marginBottom: '1.5rem',
            color: '#4f46e5'
          }}>
            About BeanX
          </h1>
          
          <div style={{
            backgroundColor: 'white',
            borderRadius: '0.5rem',
            padding: '2rem',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            border: '1px solid #e0e7ff'
          }}>
            <div style={{
              display: 'flex', 
              flexDirection: 'column',
              gap: '1.5rem'
            }}>
              <section>
                <h2 style={{
                  fontSize: '1.5rem',
                  fontWeight: 'bold',
                  marginBottom: '0.75rem',
                  color: '#4f46e5'
                }}>Our Mission</h2>
                <p style={{color: '#4b5563', lineHeight: '1.6'}}>
                  At BeanX, our mission is to empower content creators by providing innovative tools and technologies 
                  that help monetize their digital content. We believe that creators should be fairly compensated 
                  for their work, and we're dedicated to building a platform that makes this possible.
                </p>
              </section>
              
              <section>
                <h2 style={{
                  fontSize: '1.5rem',
                  fontWeight: 'bold',
                  marginBottom: '0.75rem',
                  color: '#4f46e5'
                }}>Our Story</h2>
                <p style={{color: '#4b5563', lineHeight: '1.6'}}>
                  BeanX was founded in 2023 by a team of technology enthusiasts who saw a gap in the market for 
                  creator-focused monetization tools. Having experienced the challenges of content monetization 
                  firsthand, our founders set out to build a platform that would make it easier for creators to earn 
                  from their content while maintaining creative control.
                </p>
                <p style={{color: '#4b5563', lineHeight: '1.6', marginTop: '1rem'}}>
                  Since our launch, we've helped thousands of creators across various platforms increase 
                  their revenue and expand their audience reach through our innovative overlay technology 
                  and distribution network.
                </p>
              </section>
              
              <section>
                <h2 style={{
                  fontSize: '1.5rem',
                  fontWeight: 'bold',
                  marginBottom: '0.75rem',
                  color: '#4f46e5'
                }}>Our Team</h2>
                <p style={{color: '#4b5563', lineHeight: '1.6'}}>
                  Our diverse team brings together expertise in video technology, digital marketing, and creator economics. 
                  We're passionate about building tools that help creators thrive in the digital economy.
                </p>
              </section>
              
              <section>
                <h2 style={{
                  fontSize: '1.5rem',
                  fontWeight: 'bold',
                  marginBottom: '0.75rem',
                  color: '#4f46e5'
                }}>Contact Us</h2>
                <p style={{color: '#4b5563', lineHeight: '1.6'}}>
                  Have questions or feedback? We'd love to hear from you! Reach out to our team at 
                  <a href="mailto:support@beanx.com" style={{color: '#4f46e5', textDecoration: 'none', marginLeft: '0.25rem'}}>
                    support@beanx.com
                  </a>.
                </p>
              </section>
            </div>
          </div>
        </div>
      </main>
      
      {/* Footer */}
      <Footer />
    </div>
  );
}