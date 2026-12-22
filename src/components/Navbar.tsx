"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ChevronDown, Bot, Download, Heart, Users, User, ClipboardList, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ThemeToggle from "@/components/ThemeToggle";
import UserAvatar from "@/components/UserAvatar";

const logo = "/images/ybf-logo.jpeg";

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const navLinks = [
    { name: "Home", path: "/" },
    { name: "Messages", path: "/messages" },
    { name: "Gallery", path: "/gallery" },
    { name: "Testimonies", path: "/testimonies" },
    { name: "Q&A", path: "/qa" },
    { name: "Books", path: "/books" },
    { name: "Blog", path: "/blog" },
    { name: "Visions & Dreams", path: "/visions-dreams" },
    { name: "Prayer Requests", path: "/prayer-requests" },
    { name: "GospelBuddy.AI", path: "/gospel-buddy" },
    { name: "Install App", path: "/install" },
    { name: "Profile", path: "/profile" },
    { name: "Registration", path: "/registration" },
    { name: "Support", path: "/partner" },
    { name: "Admin Q&A", path: "/admin-qa" },
    { name: "Admin News", path: "/admin-announcements" },
    { name: "Manage Users", path: "/admin-users" },
    { name: "Participant Lookup", path: "/admin-participants" },
    {
      name: "WhatsApp",
      path: "https://chat.whatsapp.com/DzxsuHOQQpo6II0RK22VN0",
      external: true,
    },
  ];

  const isActive = (path: string) => pathname === path;

  return (
    <nav className='sticky top-0 z-50 glass border-b'>
      <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'>
        <div className='flex justify-between items-center h-16'>
          <Link
            href='/'
            className='flex items-center gap-3 hover:opacity-80 transition-smooth'
          >
            <img src={logo} alt='YBF Logo' className='h-10 w-auto rounded-lg shadow-soft' />
            <span className='font-display font-bold text-lg text-primary hidden sm:block'>
              YBFI
            </span>
          </Link>

          <div className='hidden lg:flex items-center gap-1'>
            <Link href='/'>
              <Button
                variant={isActive("/") ? "default" : "ghost"}
                className='transition-smooth'
              >
                Home
              </Button>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant='ghost' className='transition-smooth'>
                  Growth <ChevronDown className='ml-1 h-4 w-4' />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className='bg-background border shadow-lg'>
                <DropdownMenuItem asChild>
                  <Link href='/messages' className='w-full cursor-pointer'>
                    Messages
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/books' className='w-full cursor-pointer'>
                    Books
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/blog' className='w-full cursor-pointer'>
                    Blog
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/visions-dreams' className='w-full cursor-pointer'>
                    Visions & Dreams
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/prayer-requests' className='w-full cursor-pointer flex items-center gap-2'>
                    <Heart className="h-4 w-4 text-red-500" />
                    Prayer Requests
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/gospel-buddy' className='w-full cursor-pointer flex items-center gap-2'>
                    <Bot className="h-4 w-4 text-primary" />
                    GospelBuddy.AI
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/install' className='w-full cursor-pointer flex items-center gap-2'>
                    <Download className="h-4 w-4 text-green-500" />
                    Install App
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Link href='/gallery'>
              <Button
                variant={isActive("/gallery") ? "default" : "ghost"}
                className='transition-smooth'
              >
                Gallery
              </Button>
            </Link>

            <Link href='/testimonies'>
              <Button
                variant={isActive("/testimonies") ? "default" : "ghost"}
                className='transition-smooth'
              >
                Testimonies
              </Button>
            </Link>

            <Link href='/qa'>
              <Button
                variant={isActive("/qa") ? "default" : "ghost"}
                className='transition-smooth'
              >
                Q&A
              </Button>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant='ghost' className='transition-smooth'>
                  Programs & Support <ChevronDown className='ml-1 h-4 w-4' />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className='bg-background border shadow-lg'>
                <DropdownMenuItem asChild>
                  <Link href='/registration' className='w-full cursor-pointer flex items-center gap-2'>
                    <ClipboardList className="h-4 w-4" />
                    Registration
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/partner' className='w-full cursor-pointer flex items-center gap-2'>
                    <Heart className="h-4 w-4" />
                    Support
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant='ghost' className='transition-smooth'>
                  Admin <ChevronDown className='ml-1 h-4 w-4' />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className='bg-background border shadow-lg'>
                <DropdownMenuItem asChild>
                  <Link href='/admin-qa' className='w-full cursor-pointer'>
                    Admin Q&A
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/admin-announcements' className='w-full cursor-pointer'>
                    Admin News
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/admin-users' className='w-full cursor-pointer flex items-center gap-2'>
                    <Users className="h-4 w-4" />
                    Manage Users
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/admin-participants' className='w-full cursor-pointer flex items-center gap-2'>
                    <Search className="h-4 w-4" />
                    Participant Lookup
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <a
              href='https://chat.whatsapp.com/DzxsuHOQQpo6II0RK22VN0'
              target='_blank'
              rel='noopener noreferrer'
            >
              <Button variant='ghost' className='transition-smooth'>
                WhatsApp
              </Button>
            </a>

            <ThemeToggle />
            <UserAvatar />
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <UserAvatar />
            <button
              className='p-2 rounded-lg hover:bg-muted transition-smooth'
              onClick={() => setIsOpen(!isOpen)}
              aria-label='Toggle menu'
            >
              {isOpen ? <X className='h-6 w-6' /> : <Menu className='h-6 w-6' />}
            </button>
          </div>
        </div>
      </div>

      {isOpen && (
        <div className='lg:hidden border-t animate-fade-in'>
          <div className='px-2 pt-2 pb-3 space-y-1'>
            {navLinks.map((link) =>
              link.external ? (
                <a
                  key={link.path}
                  href={link.path}
                  target='_blank'
                  rel='noopener noreferrer'
                  onClick={() => setIsOpen(false)}
                >
                  <Button
                    variant='ghost'
                    className='w-full justify-start transition-smooth'
                  >
                    {link.name}
                  </Button>
                </a>
              ) : (
                <Link
                  key={link.path}
                  href={link.path}
                  onClick={() => setIsOpen(false)}
                >
                  <Button
                    variant={isActive(link.path) ? "default" : "ghost"}
                    className='w-full justify-start transition-smooth'
                  >
                    {link.name === "GospelBuddy.AI" && <Bot className="h-4 w-4 mr-2 text-primary" />}
                    {link.name === "Install App" && <Download className="h-4 w-4 mr-2 text-green-500" />}
                    {link.name === "Prayer Requests" && <Heart className="h-4 w-4 mr-2 text-red-500" />}
                    {link.name === "Profile" && <User className="h-4 w-4 mr-2 text-primary" />}
                    {link.name === "Manage Users" && <Users className="h-4 w-4 mr-2" />}
                    {link.name === "Participant Lookup" && <Search className="h-4 w-4 mr-2" />}
                    {link.name === "Registration" && <ClipboardList className="h-4 w-4 mr-2" />}
                    {link.name}
                  </Button>
                </Link>
              )
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
